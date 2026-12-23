import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import AppIcon from '../../components/common/AppIcon';
import PersonAvatar from '../../components/common/PersonAvatar';
import Notice from '../../components/common/Notice';
import PremiumCard from '../../components/common/PremiumCard';
import PressableScale from '../../components/common/PressableScale';
import { ScreenLayout } from '../../components/common/ScreenLayout';
import SkeletonList from '../../components/common/Skeleton';
import { useAuthentication } from '../../context/AuthenticationContext';
import { useChat } from '../../context/ChatContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import useRefresh from '../../hooks/useRefresh';
import { formatRelativeTime } from '../../utils/formatters';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { radii, spacing } from '../../theme';

export default function ChatHomeScreen({ navigation, route }) {
  const { colors, typography } = useTheme();
  const styles = useStyles();
  const workspaceId = Number(route.params?.workspaceId);
  const { workspaces, listMembers } = useWorkspace();
  const { user } = useAuthentication();
  const { conversations, refreshConversations, openGroup, openPrivate, isLoading, error } = useChat();
  const userId = Number(user?.id);
  const workspace = workspaces.find((item) => item.id === workspaceId);
  const [members, setMembers] = useState([]);
  const [membersError, setMembersError] = useState('');
  const [openingId, setOpeningId] = useState(null);

  const load = useCallback(async () => {
    setMembersError('');
    try {
      const [, loadedMembers] = await Promise.all([refreshConversations(workspaceId), listMembers(workspaceId)]);
      setMembers(loadedMembers || []);
    } catch (requestError) {
      setMembersError(requestError?.message || 'Workspace members could not be loaded.');
    }
  }, [workspaceId, refreshConversations, listMembers]);
  const { refreshing, onRefresh } = useRefresh(load);
  useEffect(() => { load(); }, [load]);

  const privateChats = conversations.filter((item) => item.type === 'private');
  const partnerIds = new Set(privateChats.flatMap((item) => item.participants.map((person) => person.id)));
  const newContacts = members.filter((member) => member.id !== userId && !partnerIds.has(member.id));

  const openWith = async (id, openConversation) => {
    if (openingId) return;
    setOpeningId(id);
    const conversation = await openConversation();
    setOpeningId(null);
    if (conversation) navigation.navigate('ChatConversation', { workspaceId, conversationId: conversation.id });
  };

  return (
    <ScreenLayout navigation={navigation} title="Chat" subtitle={workspace?.name || 'Workspace'} refreshing={refreshing} onRefresh={onRefresh}>
      <Notice message={error || membersError} actionLabel="Try again" onAction={load} />
      <PressableScale scaleTo={0.985} accessibilityLabel="Open the workspace group chat" disabled={Boolean(openingId)} style={styles.group} onPress={() => openWith('group', () => openGroup(workspaceId))}>
        <View style={styles.groupIcon}><AppIcon name="users" size={22} color={colors.onAccent} /></View>
        <View style={styles.copy}>
          <Text style={typography.section}>Group chat</Text>
          <Text style={typography.muted}>Talk with everyone in this workspace</Text>
        </View>
        <AppIcon name="chevron-right" size={18} color={colors.navySoft} />
      </PressableScale>

      <Text style={styles.heading}>Direct messages</Text>
      {privateChats.length ? (
        <PremiumCard style={styles.list}>
          {privateChats.map((conversation, index) => {
            const others = conversation.participants.filter((person) => person.id !== userId);
            const name = others.map((person) => person.name).join(', ') || 'Private conversation';
            return (
              <PressableScale key={conversation.id} scaleTo={0.985} accessibilityLabel={`Open chat with ${name}`} style={[styles.row, index > 0 && styles.divider]} onPress={() => navigation.navigate('ChatConversation', { workspaceId, conversationId: conversation.id })}>
                <PersonAvatar userId={others[0]?.id} avatarUrl={others[0]?.avatarUrl} name={name} size={42} />
                <View style={styles.copy}>
                  <Text style={typography.strong} numberOfLines={1}>{name}</Text>
                  <Text style={typography.muted} numberOfLines={1}>{conversation.lastMessage || 'No messages yet.'}</Text>
                </View>
                <Text style={typography.caption}>{formatRelativeTime(conversation.lastMessageAt)}</Text>
              </PressableScale>
            );
          })}
        </PremiumCard>
      ) : isLoading ? <SkeletonList count={2} height={72} /> : error ? <Text style={styles.empty}>Your conversations could not be loaded.</Text> : <Text style={styles.empty}>No direct messages yet.{newContacts.length ? ' Pick a teammate below.' : ''}</Text>}

      {newContacts.length ? (
        <>
          <Text style={styles.heading}>Start a conversation</Text>
          <PremiumCard style={styles.list}>
            {newContacts.map((member, index) => (
              <PressableScale key={member.id} scaleTo={0.985} accessibilityLabel={`Message ${member.name}`} disabled={Boolean(openingId)} style={[styles.row, index > 0 && styles.divider]} onPress={() => openWith(member.id, () => openPrivate(workspaceId, member.id))}>
                <PersonAvatar userId={member.id} avatarUrl={member.avatarUrl} name={member.name} size={38} />
                <View style={styles.copy}>
                  <Text style={typography.strong} numberOfLines={1}>Message {member.name}</Text>
                  <Text style={typography.caption}>{member.role}</Text>
                </View>
                <AppIcon name="message-circle" size={19} color={colors.indigo} />
              </PressableScale>
            ))}
          </PremiumCard>
        </>
      ) : null}
    </ScreenLayout>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  group: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.indigoSoft, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radii.lg, borderCurve: 'continuous', padding: spacing.md },
  groupIcon: { width: 46, height: 46, borderRadius: radii.md, borderCurve: 'continuous', backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1 },
  heading: { ...typography.section, marginTop: spacing.lg, marginBottom: spacing.sm },
  list: { paddingVertical: 4 },
  row: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  empty: { ...typography.muted },
}));
