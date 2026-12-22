import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import PriorityIndicator from '../../components/project/PriorityIndicator';
import TaskAttachments from '../../components/task/TaskAttachments';
import TaskComments from '../../components/task/TaskComments';
import TaskStatusBadge from '../../components/task/TaskStatusBadge';
import { useTask } from '../../context/TaskContext';
import { useProject } from '../../context/ProjectContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAuthentication } from '../../context/AuthenticationContext';
import { canContributeToTask, canManageTasks, canUpdateTaskStatus, CURRENT_USER_ID, getMembership } from '../../utils/taskPermissions';

const statuses = ['To Do', 'In Progress', 'In Review', 'Done'];

export default function TaskDetailsScreen({ navigation, route }) {
  const { taskId, projectId, workspaceId, currentUserId = CURRENT_USER_ID } = route.params || {};
  const { getTask, getTaskDetails, deleteTask, updateTaskStatus, loadComments, addComment, loadAttachments, addAttachment, downloadAttachment, deleteAttachment, subscribeToTask, isLoading, error } = useTask();
  const { projects } = useProject();
  const { workspaces } = useWorkspace();
  const { user } = useAuthentication();
  const effectiveUserId = currentUserId ?? user?.id;
  const task = getTask(taskId);
  const project = projects.find((item) => item.id === Number(projectId));
  const workspace = workspaces.find((item) => item.id === Number(workspaceId));
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState('');
  const [attachmentsLoading, setAttachmentsLoading] = useState(false);
  const [attachmentsError, setAttachmentsError] = useState('');

  useEffect(() => {
    if (!task) getTaskDetails(workspaceId, projectId, taskId).catch(() => {});
  }, [task, getTaskDetails, workspaceId, projectId, taskId]);
  const refreshTaskActivity = useCallback(() => {
    if (!task) return undefined;
    const unsubscribe = subscribeToTask(workspaceId, projectId, task.id);
    setCommentsError('');
    setAttachmentsError('');
    setCommentsLoading(true);
    loadComments(task.id, workspaceId, projectId)
      .catch((requestError) => setCommentsError(requestError.message || 'Could not load comments.'))
      .finally(() => setCommentsLoading(false));
    setAttachmentsLoading(true);
    loadAttachments(task.id, workspaceId, projectId)
      .catch((requestError) => setAttachmentsError(requestError.message || 'Could not load attachments.'))
      .finally(() => setAttachmentsLoading(false));
    const fallbackTimer = setInterval(() => {
      getTaskDetails(workspaceId, projectId, task.id).catch(() => {});
      loadComments(task.id, workspaceId, projectId).catch(() => {});
    }, 15000);
    return () => { unsubscribe?.(); clearInterval(fallbackTimer); };
  }, [task?.id, loadComments, loadAttachments, getTaskDetails, subscribeToTask, workspaceId, projectId]);

  useFocusEffect(refreshTaskActivity);

  if (isLoading && !task) return <SafeAreaView style={styles.container}><ActivityIndicator color="#2563EB" style={styles.loading} /></SafeAreaView>;
  if (!task || !workspace || !project) return <SafeAreaView style={styles.container}><Text style={styles.missing}>{error || 'Task not found.'}</Text><TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}><Text style={styles.backText}>Go Back</Text></TouchableOpacity></SafeAreaView>;

  const membership = getMembership(workspace, effectiveUserId);
  const assignee = task.assignee || workspace.members?.find((member) => member.id === task.assigneeId);
  const manager = canManageTasks(workspace, effectiveUserId);
  const canStatus = canUpdateTaskStatus(task, workspace, effectiveUserId);
  const canContribute = canContributeToTask(workspace, effectiveUserId);
  const handleDelete = () => Alert.alert('Delete Task', 'This task will be permanently removed from the backend.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: async () => { const result = await deleteTask(task.id, workspaceId, projectId); if (result.success) navigation.goBack(); } }]);
  const handleComment = (text) => addComment(task.id, { text }, workspaceId, projectId);
  const handleAttachment = (attachment) => addAttachment(task.id, attachment, workspaceId, projectId);
  const handleDownload = (attachment) => downloadAttachment(task.id, attachment.id, workspaceId, projectId);
  const handleDeleteAttachment = (attachment) => deleteAttachment(task.id, attachment.id, workspaceId, projectId);

  return <SafeAreaView style={styles.container}><ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
    <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}><Text style={styles.backText}>‹ Tasks</Text></TouchableOpacity>
    <View style={styles.header}><Text style={styles.title}>{task.title}</Text><TaskStatusBadge status={task.status} /></View>
    <Text style={styles.projectName}>{project.name}</Text><Text style={styles.description}>{task.description || 'No description provided.'}</Text>
    <View style={styles.card}><View style={styles.row}><Text style={styles.label}>Priority</Text><PriorityIndicator priority={task.priority} /></View><View style={styles.row}><Text style={styles.label}>Assignee</Text><Text style={styles.value}>{assignee?.name || assignee?.fullName || 'Unknown'}</Text></View><View style={styles.row}><Text style={styles.label}>Start date</Text><Text style={styles.value}>{task.startDate}</Text></View><View style={styles.row}><Text style={styles.label}>Deadline</Text><Text style={styles.value}>{task.deadline || 'Not set'}</Text></View></View>
    {canStatus ? <View style={styles.statusSection}><Text style={styles.sectionTitle}>Update Status</Text><View style={styles.statuses}>{statuses.map((status) => <TouchableOpacity key={status} style={[styles.statusOption, task.status === status && styles.activeStatus]} onPress={() => updateTaskStatus(task.id, status, workspaceId, projectId)}><Text style={[styles.statusText, task.status === status && styles.activeStatusText]}>{status}</Text></TouchableOpacity>)}</View></View> : <Text style={styles.permissionNote}>You can update status only for tasks assigned to you.</Text>}
    {manager ? <View style={styles.actions}><TouchableOpacity style={styles.editButton} onPress={() => navigation.navigate('EditTask', { taskId: task.id, projectId, workspaceId, currentUserId: effectiveUserId })}><Text style={styles.editText}>Edit Task</Text></TouchableOpacity><TouchableOpacity style={styles.deleteButton} onPress={handleDelete}><Text style={styles.deleteText}>Delete</Text></TouchableOpacity></View> : null}
    <TaskComments comments={task.comments || []} onAddComment={handleComment} canAdd={canContribute} isLoading={commentsLoading} error={commentsError} />
    <TaskAttachments attachments={task.attachments || []} onAddAttachment={handleAttachment} onDownload={handleDownload} onDelete={handleDeleteAttachment} canAdd={canContribute} canDelete={manager} isLoading={attachmentsLoading} error={attachmentsError} />
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: '#F8FAFC' }, content: { padding: 22, paddingBottom: 35 }, backButton: { alignSelf: 'flex-start', marginBottom: 25 }, backText: { color: '#2563EB', fontSize: 15, fontWeight: '600' }, loading: { marginTop: 100 }, header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }, title: { flex: 1, color: '#111827', fontSize: 27, fontWeight: 'bold', marginRight: 10 }, projectName: { color: '#2563EB', fontSize: 12, fontWeight: '700', marginTop: 9 }, description: { color: '#6B7280', fontSize: 14, lineHeight: 21, marginTop: 12, marginBottom: 20 }, card: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18 }, row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' }, label: { color: '#9CA3AF', fontSize: 13 }, value: { color: '#374151', fontSize: 13, fontWeight: '600' }, statusSection: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18, marginTop: 14 }, sectionTitle: { color: '#111827', fontSize: 16, fontWeight: '700', marginBottom: 12 }, statuses: { flexDirection: 'row', flexWrap: 'wrap' }, statusOption: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 9, paddingHorizontal: 9, paddingVertical: 8, marginRight: 6, marginBottom: 6 }, activeStatus: { backgroundColor: '#EFF6FF', borderColor: '#2563EB' }, statusText: { color: '#4B5563', fontSize: 11 }, activeStatusText: { color: '#2563EB', fontWeight: '700' }, permissionNote: { color: '#9CA3AF', fontSize: 12, marginTop: 14 }, actions: { flexDirection: 'row', marginTop: 14 }, editButton: { flex: 1, height: 50, borderRadius: 12, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center', marginRight: 8 }, editText: { color: '#FFFFFF', fontWeight: '700' }, deleteButton: { width: 90, height: 50, borderRadius: 12, backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center' }, deleteText: { color: '#B91C1C', fontWeight: '700' }, missing: { color: '#111827', textAlign: 'center', marginTop: 100, fontSize: 18, fontWeight: '700' },
});
