import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import PersonAvatar from '../../components/common/PersonAvatar';
import Chips from '../../components/common/Chips';
import PremiumButton from '../../components/common/PremiumButton';
import PremiumCard from '../../components/common/PremiumCard';
import { ScreenLayout, ScreenMessage } from '../../components/common/ScreenLayout';
import PriorityIndicator from '../../components/project/PriorityIndicator';
import TaskAttachments from '../../components/task/TaskAttachments';
import TaskComments from '../../components/task/TaskComments';
import TaskStatusBadge, { taskStatuses, taskStatusLooks } from '../../components/task/TaskStatusBadge';
import { useDialog } from '../../context/DialogContext';
import { useTask } from '../../context/TaskContext';
import useProjectScope from '../../hooks/useProjectScope';
import useStatusChange from '../../hooks/useStatusChange';
import { formatCalendarDate, isPastDate } from '../../utils/formatters';
import { canContributeToTask, canUpdateTaskStatus } from '../../utils/taskPermissions';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { spacing } from '../../theme';

const statusOptions = taskStatuses.map((status) => ({ value: status, label: status, icon: taskStatusLooks[status].icon }));

export default function TaskDetailsScreen({ navigation, route }) {
  const { typography } = useTheme();
  const styles = useStyles();
  const { taskId, section } = route.params || {};
  const { projectId, workspaceId, project, workspace, effectiveUserId, canManage, isResolving } = useProjectScope(route);
  const { getTask, getTaskDetails, deleteTask, loadComments, addComment, loadAttachments, addAttachment, downloadAttachment, deleteAttachment, subscribeToTask } = useTask();
  const { confirm, toast } = useDialog();
  const { savingId, changeStatus } = useStatusChange(workspaceId, projectId);
  const task = getTask(taskId);
  const loadedTaskId = task?.id;
  const [lookupError, setLookupError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentsError, setCommentsError] = useState('');
  const [attachmentsLoading, setAttachmentsLoading] = useState(false);
  const [attachmentsError, setAttachmentsError] = useState('');
  const scrollRef = useRef(null);
  const attachmentsY = useRef(0);

  // Notifications can open a task that no list has loaded yet.
  const lookUpTask = useCallback(() => {
    setLookupError('');
    getTaskDetails(workspaceId, projectId, taskId).catch((requestError) => setLookupError(requestError?.message || 'Task not found.'));
  }, [getTaskDetails, workspaceId, projectId, taskId]);
  useEffect(() => { if (!loadedTaskId && !isDeleting) lookUpTask(); }, [loadedTaskId, isDeleting, lookUpTask]);

  const refreshAttachments = useCallback(() => {
    setAttachmentsError('');
    setAttachmentsLoading(true);
    loadAttachments(loadedTaskId, workspaceId, projectId)
      .catch((requestError) => setAttachmentsError(requestError.message || 'Could not load attachments.'))
      .finally(() => setAttachmentsLoading(false));
  }, [loadedTaskId, loadAttachments, workspaceId, projectId]);

  const refreshTaskActivity = useCallback(() => {
    if (!loadedTaskId) return undefined;
    const unsubscribe = subscribeToTask(workspaceId, projectId, loadedTaskId);
    setCommentsError('');
    setCommentsLoading(true);
    loadComments(loadedTaskId, workspaceId, projectId)
      .catch((requestError) => setCommentsError(requestError.message || 'Could not load comments.'))
      .finally(() => setCommentsLoading(false));
    refreshAttachments();
    const fallbackTimer = setInterval(() => {
      getTaskDetails(workspaceId, projectId, loadedTaskId).catch(() => {});
      loadComments(loadedTaskId, workspaceId, projectId).catch(() => {});
    }, 15000);
    return () => { unsubscribe?.(); clearInterval(fallbackTimer); };
  }, [loadedTaskId, loadComments, refreshAttachments, getTaskDetails, subscribeToTask, workspaceId, projectId]);
  useFocusEffect(refreshTaskActivity);

  // The attachment shortcut on the task list lands directly on that section,
  // once the comments above it have their final height.
  const [sectionPending, setSectionPending] = useState(section === 'attachments');
  useEffect(() => {
    if (!sectionPending || !loadedTaskId || commentsLoading) return undefined;
    const timer = setTimeout(() => {
      scrollRef.current?.scrollTo({ y: attachmentsY.current, animated: true });
      setSectionPending(false);
    }, 120);
    return () => clearTimeout(timer);
  }, [sectionPending, loadedTaskId, commentsLoading]);

  if (isDeleting) return <ScreenMessage navigation={navigation} type="loading" title="Deleting task" />;
  if (!task && !lookupError) return <ScreenMessage navigation={navigation} type="loading" title="Loading task" />;
  if ((!workspace || !project) && isResolving) return <ScreenMessage navigation={navigation} type="loading" title="Loading project" />;
  if (!task || !workspace || !project) return <ScreenMessage navigation={navigation} title="Task not available" message={lookupError || 'You may no longer have access to it.'} onRetry={task ? undefined : lookUpTask} />;

  const assignee = task.assignee || workspace.members?.find((member) => member.id === task.assigneeId);
  const assigneeName = assignee?.name || assignee?.fullName || 'Unknown';
  const canStatus = canUpdateTaskStatus(task, workspace, effectiveUserId);
  const canContribute = canContributeToTask(workspace, effectiveUserId);
  const overdue = task.status !== 'Done' && isPastDate(task.deadline);

  const handleDelete = async () => {
    if (!await confirm({ title: 'Delete task?', message: `"${task.title}" will be permanently removed, with its comments and attachments.`, confirmLabel: 'Delete', destructive: true })) return;
    setIsDeleting(true);
    const result = await deleteTask(task.id, workspaceId, projectId);
    if (!result.success) { setIsDeleting(false); toast(result.error, 'danger'); return; }
    toast('Task deleted.');
    navigation.goBack();
  };

  return (
    <ScreenLayout
      form
      scrollRef={scrollRef}
      navigation={navigation}
      title="Task"
      subtitle={project.name}
      action={canManage ? { icon: 'edit', label: 'Edit task', onPress: () => navigation.navigate('EditTask', { taskId: task.id, projectId, workspaceId, currentUserId: effectiveUserId }) } : undefined}
    >
      <TaskStatusBadge status={task.status} />
      <Text accessibilityRole="header" style={styles.title}>{task.title}</Text>
      <Text style={styles.description}>{task.description || 'No description provided.'}</Text>

      <PremiumCard style={styles.facts}>
        <Fact label="Assignee"><PersonAvatar userId={task.assigneeId} avatarUrl={assignee?.avatarUrl} name={assigneeName} size={24} /><Text style={styles.value} numberOfLines={1}>{assigneeName}</Text></Fact>
        <Fact label="Priority"><PriorityIndicator priority={task.priority} compact /></Fact>
        <Fact label="Start date"><Text style={styles.value}>{formatCalendarDate(task.startDate)}</Text></Fact>
        <Fact label="Deadline" last><Text style={[styles.value, overdue && styles.overdue]}>{overdue ? 'Overdue, ' : ''}{formatCalendarDate(task.deadline, 'No deadline')}</Text></Fact>
      </PremiumCard>

      <PremiumCard style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Status</Text>
        {canStatus
          ? <Chips options={statusOptions} value={task.status} disabled={savingId === task.id} style={styles.chips} onChange={(status) => changeStatus(task, status)} />
          : <Text style={typography.muted}>You can change the status of tasks assigned to you.</Text>}
      </PremiumCard>

      <TaskComments comments={task.comments || []} onAddComment={(text) => addComment(task.id, { text }, workspaceId, projectId)} canAdd={canContribute} isLoading={commentsLoading} error={commentsError} />
      <View onLayout={(event) => { attachmentsY.current = event.nativeEvent.layout.y; }}>
        <TaskAttachments
          attachments={task.attachments || []}
          onAddAttachment={(attachment, onProgress) => addAttachment(task.id, attachment, workspaceId, projectId, onProgress)}
          onDownload={(attachment, onProgress) => downloadAttachment(task.id, attachment, workspaceId, projectId, onProgress)}
          onDelete={(attachment) => deleteAttachment(task.id, attachment.id, workspaceId, projectId)}
          canAdd={canContribute}
          canDelete={canManage}
          isLoading={attachmentsLoading}
          error={attachmentsError}
          onRetry={refreshAttachments}
        />
      </View>
      {canManage ? <PremiumButton label="Delete task" icon="trash-2" variant="destructive" style={styles.delete} onPress={handleDelete} /> : null}
    </ScreenLayout>
  );
}

function Fact({ label, last, children }) {
  const { typography } = useTheme();
  const styles = useStyles();
  return (
    <View style={[styles.fact, !last && styles.divider]}>
      <Text style={typography.muted}>{label}</Text>
      <View style={styles.factValue}>{children}</View>
    </View>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  title: { ...typography.title, marginTop: spacing.sm },
  description: { ...typography.body, color: colors.navySoft, marginTop: spacing.xs, marginBottom: spacing.lg },
  facts: { paddingVertical: 4 },
  fact: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  factValue: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  value: { ...typography.label, color: colors.text, flexShrink: 1 },
  overdue: { color: colors.danger },
  section: { marginTop: 14 },
  sectionTitle: { ...typography.section, marginBottom: 12 },
  chips: { marginBottom: -spacing.md },
  delete: { marginTop: spacing.lg },
}));
