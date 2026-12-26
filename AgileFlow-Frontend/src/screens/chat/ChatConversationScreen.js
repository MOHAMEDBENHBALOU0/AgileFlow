import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Text, TextInput, View } from 'react-native';
import AppScreen from '../../components/common/AppScreen';
import PersonAvatar from '../../components/common/PersonAvatar';
import AppIcon from '../../components/common/AppIcon';
import IconButton from '../../components/common/IconButton';
import Notice from '../../components/common/Notice';
import PressableScale from '../../components/common/PressableScale';
import ScreenState from '../../components/common/ScreenState';
import { useAuthentication } from '../../context/AuthenticationContext';
import { useChat } from '../../context/ChatContext';
import { formatRelativeTime, formatTime } from '../../utils/formatters';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { layout, spacing } from '../../theme';

const GROUP_WINDOW = 5 * 60 * 1000;
const isSameDay = (a, b) => Boolean(a && b) && new Date(a).toDateString() === new Date(b).toDateString();

function dayLabel(value) {
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (isSameDay(value, today)) return 'Today';
  if (isSameDay(value, yesterday)) return 'Yesterday';
  // Eight days back always formats as a date instead of a relative time.
  return formatRelativeTime(value, new Date(new Date(value).getTime() + 8 * 24 * 60 * 60 * 1000));
}

export default function ChatConversationScreen({ navigation, route }) {
  const { colors, isDark, typography } = useTheme();
  const styles = useStyles();
  const { workspaceId, conversationId } = route.params || {};
  const { user } = useAuthentication();
  const { activeConversation, messages: loadedMessages, isLoading, isSending, error, connectionState, typingUserId, onlineUsers, loadConversation, leaveConversation, loadOlderMessages, sendMessage, sendTyping } = useChat();
  const [text, setText] = useState('');
  const [sendError, setSendError] = useState('');
  const load = useCallback(() => loadConversation(workspaceId, conversationId), [loadConversation, workspaceId, conversationId]);
  useEffect(() => { load(); return () => leaveConversation(conversationId); }, [load, leaveConversation, conversationId]);

  const userId = Number(user?.id);
  // The context keeps the last conversation, so ignore it until this one arrives.
  const conversation = activeConversation?.id === Number(conversationId) ? activeConversation : null;
  const messages = useMemo(() => (conversation ? [...loadedMessages].reverse() : []), [conversation, loadedMessages]);
  const isGroup = conversation?.type === 'group';
  const others = conversation?.participants?.filter((item) => item.id !== userId) || [];
  const title = isGroup ? 'Group chat' : others.map((item) => item.name).join(', ') || 'Conversation';
  const isOnline = connectionState === 'online';
  const partnerOnline = isOnline && !isGroup && others.some((item) => onlineUsers.has(item.id));
  const typingName = conversation?.participants?.find((item) => item.id === typingUserId)?.name;
  const status = !isOnline ? 'Reconnecting…' : partnerOnline ? 'Online' : isGroup && conversation.participants.length ? `${conversation.participants.length} members` : 'Connected';

  const submit = async () => {
    if (!text.trim() || isSending) return;
    setSendError('');
    const result = await sendMessage(text);
    if (result.success) { setText(''); sendTyping(false); } else setSendError(result.error);
  };

  const renderMessage = ({ item, index }) => {
    const mine = item.senderId === userId;
    const previous = messages[index + 1];
    const startsDay = item.createdAt && !isSameDay(previous?.createdAt, item.createdAt);
    const startsGroup = startsDay || previous?.senderId !== item.senderId || new Date(item.createdAt) - new Date(previous.createdAt) > GROUP_WINDOW;
    const sender = item.senderName || 'Workspace member';
    return (
      <View style={startsGroup && styles.groupStart}>
        {startsDay ? <Text style={styles.day}>{dayLabel(item.createdAt)}</Text> : null}
        <View style={[styles.messageRow, mine && styles.messageRowMine]}>
          {!mine ? (startsGroup ? <PersonAvatar userId={item.senderId} avatarUrl={item.senderAvatarUrl} name={sender} size={30} /> : <View style={styles.avatarGap} />) : null}
          <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
            {!mine && isGroup && startsGroup ? <Text style={styles.sender}>{sender}</Text> : null}
            <Text selectable style={[styles.message, mine && styles.messageMine]}>{item.content}</Text>
            <Text style={[styles.time, mine && styles.timeMine]}>{formatTime(item.createdAt)}</Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <AppScreen clearHeader={false}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <View style={styles.header}>
          <IconButton icon="arrow-left" size={23} variant="plain" label="Go back" onPress={() => navigation.goBack()} />
          {conversation ? (isGroup
            ? <View style={styles.groupIcon}><AppIcon name="users" size={19} color={colors.indigo} /></View>
            : <PersonAvatar userId={others[0]?.id} avatarUrl={others[0]?.avatarUrl} name={title} size={38} online={partnerOnline} />) : null}
          <View style={styles.flex}>
            <Text accessibilityRole="header" style={typography.strong} numberOfLines={1}>{title}</Text>
            <Text style={[typography.caption, partnerOnline && styles.online, !isOnline && styles.offline]}>{status}</Text>
          </View>
        </View>

        {messages.length ? (
          <FlatList
            data={messages}
            inverted
            keyExtractor={(item) => String(item.id)}
            onEndReached={loadOlderMessages}
            onEndReachedThreshold={0.2}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.list}
            renderItem={renderMessage}
          />
        ) : (
          <View style={styles.state}>
            {error ? <ScreenState type="error" title="Could not load the chat" message={error} onRetry={load} />
              : isLoading || !conversation ? <ScreenState type="loading" title="Loading conversation" />
                : <ScreenState icon="message-circle" title="No messages yet" message="Say hello to start the conversation." />}
          </View>
        )}

        {typingUserId && typingUserId !== userId ? <Text accessibilityLiveRegion="polite" style={styles.typing}>{typingName || 'Someone'} is typing…</Text> : null}
        <Notice message={sendError} style={styles.notice} />
        <View style={styles.composer}>
          <TextInput
            accessibilityLabel="Message"
            value={text}
            onChangeText={(value) => { setText(value); setSendError(''); sendTyping(Boolean(value.trim())); }}
            placeholder="Write a message"
            placeholderTextColor={colors.placeholder}
            selectionColor={colors.indigo}
            keyboardAppearance={isDark ? 'dark' : 'light'}
            style={styles.input}
            multiline
            maxLength={4000}
          />
          <PressableScale accessibilityLabel="Send message" scaleTo={0.92} disabled={isSending || !text.trim() || !conversation} onPress={submit} style={[styles.send, (isSending || !text.trim() || !conversation) && styles.sendDisabled]}>
            <AppIcon name="send" size={19} color={colors.onAccent} />
          </PressableScale>
        </View>
      </KeyboardAvoidingView>
    </AppScreen>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  flex: { flex: 1 },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 6, paddingRight: layout.gutter, borderBottomWidth: 1, borderBottomColor: colors.border },
  groupIcon: { width: 38, height: 38, borderRadius: 12, borderCurve: 'continuous', backgroundColor: colors.indigoSoft, alignItems: 'center', justifyContent: 'center' },
  online: { color: colors.success },
  offline: { color: colors.warning },
  state: { flex: 1, justifyContent: 'center' },
  list: { flexGrow: 1, justifyContent: 'flex-end', width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingHorizontal: 14, paddingVertical: spacing.md },
  groupStart: { marginTop: 10 },
  day: { ...typography.caption, textAlign: 'center', marginTop: spacing.sm, marginBottom: spacing.md },
  messageRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 4, paddingRight: 44 },
  messageRowMine: { justifyContent: 'flex-end', paddingRight: 0, paddingLeft: 60 },
  avatarGap: { width: 30 },
  bubble: { flexShrink: 1, borderRadius: 18, borderCurve: 'continuous', paddingHorizontal: 13, paddingVertical: 9 },
  mine: { backgroundColor: colors.accent, borderBottomRightRadius: 6 },
  theirs: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderTopLeftRadius: 6 },
  sender: { color: colors.indigo, fontSize: 12, fontWeight: '600', marginBottom: 2 },
  message: { color: colors.text, fontSize: 15, lineHeight: 21 },
  messageMine: { color: colors.onAccent },
  time: { color: colors.textMuted, fontSize: 11, alignSelf: 'flex-end', marginTop: 2 },
  timeMine: { color: colors.onAccentMuted },
  typing: { ...typography.caption, paddingHorizontal: layout.gutter, paddingBottom: 6 },
  notice: { marginHorizontal: 12, marginBottom: 8 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border },
  input: { flex: 1, minHeight: 46, maxHeight: 120, borderWidth: 1, borderColor: colors.border, borderRadius: 23, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, color: colors.text, fontSize: 15, backgroundColor: colors.surfaceMuted, outlineStyle: 'none' },
  send: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  sendDisabled: { opacity: 0.45 },
}));
