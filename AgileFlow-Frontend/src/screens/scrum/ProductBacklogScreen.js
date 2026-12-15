import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import TaskStatusBadge from '../../components/task/TaskStatusBadge';
import PriorityIndicator from '../../components/project/PriorityIndicator';
import { useProject } from '../../context/ProjectContext';
import { useSprint } from '../../context/SprintContext';
import { useTask } from '../../context/TaskContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { canManageTasks, CURRENT_USER_ID } from '../../utils/taskPermissions';

export default function ProductBacklogScreen({ navigation, route }) {
  const { projectId, workspaceId, currentUserId = CURRENT_USER_ID } = route.params || {};
  const { projects } = useProject();
  const { workspaces } = useWorkspace();
  const { getTasksByProject } = useTask();
  const { getTaskIdsInSprints, getActiveSprint } = useSprint();
  const project = projects.find((item) => item.id === projectId);
  const workspace = workspaces.find((item) => item.id === workspaceId);
  const assignedIds = getTaskIdsInSprints(projectId);
  const backlog = getTasksByProject(projectId).filter((task) => !assignedIds.includes(task.id));
  const activeSprint = getActiveSprint(projectId);

  if (!project || !workspace) return <SafeAreaView style={styles.container}><Text style={styles.missing}>Project not found.</Text></SafeAreaView>;
  return <SafeAreaView style={styles.container}><ScrollView contentContainerStyle={styles.content}>
    <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}><Text style={styles.backText}>‹ {project.name}</Text></TouchableOpacity>
    <Text style={styles.method}>SCRUM</Text><Text style={styles.title}>Product Backlog</Text><Text style={styles.subtitle}>Tasks not assigned to a Sprint.</Text>
    {canManageTasks(workspace, currentUserId) ? <TouchableOpacity style={styles.button} onPress={() => navigation.navigate(activeSprint ? 'SprintBacklog' : 'SprintPlanning', { projectId, workspaceId, sprintId: activeSprint?.id, currentUserId })}><Text style={styles.buttonText}>{activeSprint ? 'View Active Sprint' : '+ Plan a Sprint'}</Text></TouchableOpacity> : null}
    {canManageTasks(workspace, currentUserId) ? <TouchableOpacity style={styles.secondaryButton} onPress={() => navigation.navigate('CreateTask', { projectId, workspaceId, currentUserId })}><Text style={styles.secondaryText}>+ Create Backlog Task</Text></TouchableOpacity> : null}
    {activeSprint ? <TouchableOpacity style={styles.secondaryButton} onPress={() => navigation.navigate('SprintBacklog', { projectId, workspaceId, sprintId: activeSprint.id, currentUserId })}><Text style={styles.secondaryText}>View Active Sprint</Text></TouchableOpacity> : null}
    {backlog.length ? backlog.map((task) => { const assignee = workspace.members?.find((member) => member.id === task.assigneeId); return <TouchableOpacity key={task.id} style={styles.card} onPress={() => navigation.navigate('TaskDetails', { taskId: task.id, projectId, workspaceId, currentUserId })}><Text style={styles.taskTitle}>{task.title}</Text><View style={styles.meta}><TaskStatusBadge status={task.status} /><PriorityIndicator priority={task.priority} /></View><Text style={styles.assignee}>{assignee?.name || 'Unknown assignee'}</Text></TouchableOpacity>; }) : <View style={styles.empty}><Text style={styles.emptyTitle}>Backlog is empty</Text><Text style={styles.emptyText}>All Project tasks are assigned to a Sprint, or there are no tasks yet.</Text></View>}
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: '#F8FAFC' }, content: { padding: 22, paddingBottom: 30 }, backButton: { alignSelf: 'flex-start', marginBottom: 20 }, backText: { color: '#2563EB', fontSize: 15, fontWeight: '600' }, method: { color: '#2563EB', fontSize: 11, fontWeight: '800', letterSpacing: 1 }, title: { color: '#111827', fontSize: 28, fontWeight: 'bold', marginTop: 5 }, subtitle: { color: '#6B7280', fontSize: 14, marginTop: 6, marginBottom: 20 }, button: { height: 52, borderRadius: 12, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center', marginBottom: 10 }, buttonText: { color: '#FFFFFF', fontWeight: '700' }, secondaryButton: { height: 50, borderRadius: 12, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', alignItems: 'center', justifyContent: 'center', marginBottom: 18 }, secondaryText: { color: '#2563EB', fontWeight: '700' }, card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, marginBottom: 10 }, taskTitle: { color: '#111827', fontSize: 16, fontWeight: '700' }, meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }, assignee: { color: '#6B7280', fontSize: 12, marginTop: 9 }, empty: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 28, alignItems: 'center' }, emptyTitle: { color: '#111827', fontSize: 18, fontWeight: '700', marginBottom: 7 }, emptyText: { color: '#6B7280', fontSize: 13, lineHeight: 19, textAlign: 'center' }, missing: { color: '#111827', textAlign: 'center', marginTop: 100, fontSize: 18, fontWeight: '700' },
});
