import React, { useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import AppIcon from '../common/AppIcon';
import IconButton from '../common/IconButton';
import Notice from '../common/Notice';
import PremiumButton from '../common/PremiumButton';
import PremiumCard from '../common/PremiumCard';
import ProgressBar from '../project/ProgressBar';
import { useDialog } from '../../context/DialogContext';
import { pickDocument } from '../../services/documentPicker';
import { openLocalFile } from '../../services/fileOpener';
import { formatAttachmentSize, getAttachmentMimeType, MAX_ATTACHMENT_SIZE } from '../../services/taskService';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { radii, spacing } from '../../theme';

const fileLooks = [
  { extensions: ['png', 'jpg', 'jpeg'], icon: 'image', tone: 'violet' },
  { extensions: ['pdf'], icon: 'file-text', tone: 'danger' },
  { extensions: ['xls', 'xlsx', 'csv'], icon: 'grid', tone: 'success' },
  { extensions: ['ppt', 'pptx'], icon: 'layers', tone: 'warning' },
];

function getFileLook(name) {
  const extension = String(name || '').split('.').pop().toLowerCase();
  return fileLooks.find((look) => look.extensions.includes(extension)) || { icon: 'file-text', tone: 'indigo' };
}

export default function TaskAttachments({
  attachments = [], onAddAttachment, onDownload, onDelete, canAdd, canDelete, isLoading, error: externalError, onRetry,
}) {
  const { colors, tones, typography } = useTheme();
  const styles = useStyles();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(null);
  // Percentage of the running transfer, or null while the size is unknown.
  const [progress, setProgress] = useState(null);
  const { confirm, toast } = useDialog();

  const pickAttachment = async () => {
    setError('');
    setBusy('upload');
    let discard;
    try {
      const picked = await pickDocument();
      if (picked.error) setError(picked.error);
      if (!picked.file) return;
      discard = picked.discard;
      const result = await onAddAttachment(picked.file, setProgress);
      if (result?.success === false) setError(result.error);
      else toast('Attachment uploaded.');
    } catch (requestError) {
      setError(requestError?.message || 'The file could not be uploaded.');
    } finally { discard?.(); setBusy(null); setProgress(null); }
  };

  const openAttachment = async (attachment) => {
    setError('');
    setBusy(attachment.id);
    try {
      const uri = await onDownload(attachment, setProgress);
      await openLocalFile(uri, { mimeType: getAttachmentMimeType(attachment), title: attachment.name });
    } catch (requestError) {
      setError(requestError?.message || 'The attachment could not be downloaded.');
    } finally { setBusy(null); setProgress(null); }
  };

  const confirmDelete = async (attachment) => {
    const accepted = await confirm({ title: 'Delete attachment?', message: `${attachment.name || 'This file'} will be removed. The task itself stays.`, confirmLabel: 'Delete', destructive: true });
    if (!accepted) return;
    setError('');
    setBusy(attachment.id);
    try {
      const result = await onDelete(attachment);
      if (result?.success === false) setError(result.error);
      else toast('Attachment deleted.');
    } catch (requestError) {
      setError(requestError?.message || 'The attachment could not be deleted.');
    } finally { setBusy(null); setProgress(null); }
  };

  return (
    <PremiumCard style={styles.section}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={typography.section}>Attachments{attachments.length ? ` (${attachments.length})` : ''}</Text>
        {canAdd ? <PremiumButton size="sm" variant="secondary" icon="paperclip" label="Add file" loadingLabel="Uploading…" accessibilityLabel="Add attachment" loading={busy === 'upload'} disabled={Boolean(busy)} onPress={pickAttachment} /> : null}
      </View>
      <Notice message={error || externalError} actionLabel="Try again" onAction={!error && externalError ? onRetry : undefined} />
      {busy === 'upload' && progress != null ? <ProgressBar label={progress < 100 ? 'Uploading' : 'Saving'} progress={progress} style={styles.progress} /> : null}
      {attachments.length ? attachments.map((attachment) => {
        const look = getFileLook(attachment.name);
        return (
          <View key={attachment.id} style={styles.file}>
            <View style={[styles.fileIcon, { backgroundColor: tones[look.tone].bg }]}><AppIcon name={look.icon} size={20} color={tones[look.tone].fg} /></View>
            <View style={styles.fileDetails}>
              <Text style={typography.label} numberOfLines={1}>{attachment.name}</Text>
              <Text style={typography.caption}>{busy === attachment.id && progress != null ? `Downloading ${progress}%` : formatAttachmentSize(attachment.fileSize)}</Text>
            </View>
            {busy === attachment.id ? <ActivityIndicator color={colors.indigo} style={styles.busy} /> : (
              <>
                <IconButton icon="external-link" variant="plain" label={`Open ${attachment.name}`} disabled={Boolean(busy)} onPress={() => openAttachment(attachment)} />
                {canDelete ? <IconButton icon="trash-2" variant="danger" label={`Delete ${attachment.name}`} disabled={Boolean(busy)} onPress={() => confirmDelete(attachment)} /> : null}
              </>
            )}
          </View>
        );
      }) : isLoading ? <ActivityIndicator color={colors.indigo} style={styles.loading} /> : externalError ? null : <Text style={typography.muted}>No attachments yet.</Text>}
      {canAdd ? <Text style={styles.note}>PDF, images, Office files, TXT and CSV up to {MAX_ATTACHMENT_SIZE / (1024 * 1024)} MB.</Text> : null}
    </PremiumCard>
  );
}

export { MAX_ATTACHMENT_SIZE };

const useStyles = createStyles(({ colors, typography }) => ({
  section: { marginTop: 14 },
  header: { minHeight: 40, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 },
  file: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceMuted, borderRadius: radii.md, borderCurve: 'continuous', paddingLeft: 10, paddingVertical: 8, marginBottom: 8 },
  fileIcon: { width: 40, height: 40, borderRadius: radii.sm, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  fileDetails: { flex: 1 },
  progress: { marginBottom: 12 },
  busy: { width: 44, height: 44 },
  loading: { marginVertical: spacing.md },
  note: { ...typography.caption, marginTop: spacing.sm },
}));
