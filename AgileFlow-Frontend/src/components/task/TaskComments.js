import React, { useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import PersonAvatar from '../common/PersonAvatar';
import IconButton from '../common/IconButton';
import Notice from '../common/Notice';
import PremiumCard from '../common/PremiumCard';
import TextField from '../common/TextField';
import { formatRelativeTime } from '../../utils/formatters';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { radii, spacing } from '../../theme';

export default function TaskComments({ comments, onAddComment, canAdd, isLoading, error }) {
  const { colors, typography } = useTheme();
  const styles = useStyles();
  const [text, setText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState('');

  const handleAdd = async () => {
    if (!text.trim() || isSending) return;
    setSendError('');
    setIsSending(true);
    const result = await onAddComment(text.trim());
    setIsSending(false);
    if (result?.success === false) setSendError(result.error || 'The comment could not be added.');
    else setText('');
  };

  return (
    <PremiumCard style={styles.section}>
      <Text accessibilityRole="header" style={styles.title}>Comments{comments.length ? ` (${comments.length})` : ''}</Text>
      <Notice message={error} />
      {comments.length ? comments.map((comment) => (
        <View key={comment.id} style={styles.comment}>
          <PersonAvatar userId={comment.authorId} avatarUrl={comment.authorAvatarUrl} name={comment.authorName || 'Workspace member'} size={32} />
          <View style={styles.bubble}>
            <View style={styles.meta}>
              <Text style={styles.author} numberOfLines={1}>{comment.authorName || 'Workspace member'}</Text>
              <Text style={typography.caption}>{formatRelativeTime(comment.createdAt) || 'Just now'}</Text>
            </View>
            <Text style={styles.body}>{comment.text}</Text>
          </View>
        </View>
      )) : isLoading ? <ActivityIndicator color={colors.indigo} style={styles.loading} /> : error ? null : <Text style={styles.empty}>No comments yet.</Text>}
      {canAdd ? (
        <View style={styles.composer}>
          <TextField value={text} onChangeText={(value) => { setText(value); setSendError(''); }} error={sendError} placeholder="Add a comment" multiline style={styles.field} inputStyle={styles.input} />
          <IconButton icon="send" variant="accent" label="Send comment" disabled={!text.trim() || isSending} style={styles.send} onPress={handleAdd} />
        </View>
      ) : null}
    </PremiumCard>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  section: { marginTop: 14 },
  title: { ...typography.section, marginBottom: 12 },
  comment: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  bubble: { flex: 1, backgroundColor: colors.surfaceMuted, borderRadius: radii.md, borderCurve: 'continuous', padding: 12 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3 },
  author: { ...typography.label, color: colors.text, flex: 1 },
  body: { ...typography.body, color: colors.navySoft },
  loading: { marginVertical: spacing.md },
  empty: { ...typography.muted, marginBottom: 12 },
  composer: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  field: { flex: 1, marginBottom: 0 },
  input: { minHeight: 48, maxHeight: 120 },
  send: { width: 50, height: 50 },
}));
