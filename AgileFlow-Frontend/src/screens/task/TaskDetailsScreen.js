import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import PriorityIndicator from '../../components/project/PriorityIndicator';
import TaskAttachments from '../../components/task/TaskAttachments';
import TaskComments from '../../components/task/TaskComments';
import TaskStatusBadge from '../../components/task/TaskStatusBadge';
import { useTask } from '../../context/TaskContext';
import { useProject } from '../../context/ProjectContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { canContributeToTask, canManageTasks, canUpdateTaskStatus, CURRENT_USER_ID, getMembership } from '../../utils/taskPermissions';

const statuses = ['To Do', 'In Progress', 'In Review', 'Done'];

export default function TaskDetailsScreen({ navigation, route }) {
  const { taskId, projectId, workspaceId, currentUserId = CURRENT_USER_ID } = route.params || {};
  const { getTask, deleteTask, updateTaskStatus, addComment, addAttachment } = useTask();
  const { projects } = useProject();
  const { workspaces } = useWorkspace();
  const task = getTask(taskId);
  const project = projects.find((item) => item.id === projectId);
  const workspace = workspaces.find((item) => item.id === workspaceId);
  const membership = getMembership(workspace, currentUserId);
  const assignee = workspace?.members?.find((member) => member.id === task?.assigneeId);

  if (!task || !workspace || !project) return <SafeAreaView style={styles.container}><Text style={styles.missing}>Task not found.</Text><TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}><Text style={styles.backText}>Go Back</Text></TouchableOpacity></SafeAreaView>;

  const manager = canManageTasks(workspace, currentUserId);
  const canStatus = canUpdateTaskStatus(task, workspace, currentUserId);
  const canContribute = canContributeToTask(workspace, currentUserId);
  const handleDelete = () => Alert.alert('Delete Task', 'This local task will be removed.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { deleteTask(task.id); navigation.goBack(); } }]);
  const handleComment = (text) => addComment(task.id, { authorId: currentUserId, authorName: membership?.name || 'Workspace member', text });
  const handleAttachment = (attachment) => addAttachment(task.id, attachment);

  return <SafeAreaView style={styles.container}><ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
    <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}><Text style={styles.backText}>‹ Tasks</Text></TouchableOpacity>
    <View style={styles.header}><Text style={styles.title}>{task.title}</Text><TaskStatusBadge status={task.status} /></View>
    <Text style={styles.projectName}>{project.name}</Text>
    <Text style={styles.description}>{task.description || 'No description provided.'}</Text>
    <View style={styles.card}><View style={styles.row}><Text style={styles.label}>Priority</Text><PriorityIndicator priority={task.priority} /></View><View style={styles.row}><Text style={styles.label}>Assignee</Text><Text style={styles.value}>{assignee?.name || 'Unknown'} </Text></View><View style={styles.row}><Text style={styles.label}>Start date</Text><Text style={styles.value}>{task.startDate}</Text></View><View style={styles.row}><Text style={styles.label}>Deadline</Text><Text style={styles.value}>{task.deadline || 'Not set'}</Text></View></View>
    {canStatus ? <View style={styles.statusSection}><Text style={styles.sectionTitle}>Update Status</Text><View style={styles.statuses}>{statuses.map((status) => <TouchableOpacity key={status} style={[styles.statusOption, task.status === status && styles.activeStatus]} onPress={() => updateTaskStatus(task.id, status)}><Text style={[styles.statusText, task.status === status && styles.activeStatusText]}>{status}</Text></TouchableOpacity>)}</View></View> : <Text style={styles.permissionNote}>You can update status only for tasks assigned to you.</Text>}
    {manager ? <View style={styles.actions}><TouchableOpacity style={styles.editButton} onPress={() => navigation.navigate('EditTask', { taskId: task.id, projectId, workspaceId, currentUserId })}><Text style={styles.editText}>Edit Task</Text></TouchableOpacity><TouchableOpacity style={styles.deleteButton} onPress={handleDelete}><Text style={styles.deleteText}>Delete</Text></TouchableOpacity></View> : null}
    <TaskComments comments={task.comments} onAddComment={handleComment} canAdd={canContribute} />
    <TaskAttachments attachments={task.attachments} onAddAttachment={handleAttachment} canAdd={canContribute} />
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: '#F8FAFC' }, content: { padding: 22, paddingBottom: 35 }, backButton: { alignSelf: 'flex-start', marginBottom: 25 }, backText: { color: '#2563EB', fontSize: 15, fontWeight: '600' }, header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }, title: { flex: 1, color: '#111827', fontSize: 27, fontWeight: 'bold', marginRight: 10 }, projectName: { color: '#2563EB', fontSize: 12, fontWeight: '700', marginTop: 9 }, description: { color: '#6B7280', fontSize: 14, lineHeight: 21, marginTop: 12, marginBottom: 20 }, card: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18 }, row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' }, label: { color: '#9CA3AF', fontSize: 13 }, value: { color: '#374151', fontSize: 13, fontWeight: '600' }, statusSection: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18, marginTop: 14 }, sectionTitle: { color: '#111827', fontSize: 16, fontWeight: '700', marginBottom: 12 }, statuses: { flexDirection: 'row', flexWrap: 'wrap' }, statusOption: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 9, paddingHorizontal: 9, paddingVertical: 8, marginRight: 6, marginBottom: 6 }, activeStatus: { backgroundColor: '#EFF6FF', borderColor: '#2563EB' }, statusText: { color: '#4B5563', fontSize: 11 }, activeStatusText: { color: '#2563EB', fontWeight: '700' }, permissionNote: { color: '#9CA3AF', fontSize: 12, marginTop: 14 }, actions: { flexDirection: 'row', marginTop: 14 }, editButton: { flex: 1, height: 50, borderRadius: 12, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center', marginRight: 8 }, editText: { color: '#FFFFFF', fontWeight: '700' }, deleteButton: { width: 90, height: 50, borderRadius: 12, backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center' }, deleteText: { color: '#B91C1C', fontWeight: '700' }, missing: { color: '#111827', textAlign: 'center', marginTop: 100, fontSize: 18, fontWeight: '700' },
});
