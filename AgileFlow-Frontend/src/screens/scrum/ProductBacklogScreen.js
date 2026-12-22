import React, { useEffect } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import TaskStatusBadge from '../../components/task/TaskStatusBadge';
import PriorityIndicator from '../../components/project/PriorityIndicator';
import { useProject } from '../../context/ProjectContext';
import { useSprint } from '../../context/SprintContext';
import { useTask } from '../../context/TaskContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAuthentication } from '../../context/AuthenticationContext';
import { canManageTasks, CURRENT_USER_ID } from '../../utils/taskPermissions';

export default function ProductBacklogScreen({ navigation, route }) {
  const { projectId, workspaceId, currentUserId = CURRENT_USER_ID } = route.params || {};
  const { projects } = useProject(); const { workspaces } = useWorkspace(); const { user } = useAuthentication();
  const { getTasksByProject, refreshTasks, isLoading: tasksLoading } = useTask();
  const { getTaskIdsInSprints, getActiveSprint, refreshSprints, isLoading, error } = useSprint();
  const effectiveUserId = currentUserId ?? user?.id;
  const project = projects.find((item) => item.id === Number(projectId)); const workspace = workspaces.find((item) => item.id === Number(workspaceId));
  const tasks = getTasksByProject(projectId); const assignedIds = getTaskIdsInSprints(projectId); const backlog = tasks.filter((task) => !assignedIds.includes(task.id)); const activeSprint = getActiveSprint(projectId);
  useEffect(() => { refreshTasks(workspaceId, projectId); refreshSprints(workspaceId, projectId); }, [refreshTasks, refreshSprints, workspaceId, projectId]);
  if (!project || !workspace) return <SafeAreaView style={styles.container}><Text style={styles.missing}>Project not found.</Text></SafeAreaView>;
  return <SafeAreaView style={styles.container}><ScrollView contentContainerStyle={styles.content}>
    <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}><Text style={styles.backText}>‹ {project.name}</Text></TouchableOpacity><Text style={styles.method}>SCRUM</Text><Text style={styles.title}>Product Backlog</Text><Text style={styles.subtitle}>Tasks not assigned to a Sprint.</Text>
    {canManageTasks(workspace, effectiveUserId) ? <TouchableOpacity style={styles.button} onPress={() => navigation.navigate(activeSprint ? 'SprintBacklog' : 'SprintPlanning', { projectId, workspaceId, sprintId: activeSprint?.id, currentUserId: effectiveUserId })}><Text style={styles.buttonText}>{activeSprint ? 'View Active Sprint' : '+ Plan a Sprint'}</Text></TouchableOpacity> : null}
    {canManageTasks(workspace, effectiveUserId) ? <TouchableOpacity style={styles.secondaryButton} onPress={() => navigation.navigate('CreateTask', { projectId, workspaceId, currentUserId: effectiveUserId })}><Text style={styles.secondaryText}>+ Create Backlog Task</Text></TouchableOpacity> : null}
    {isLoading || tasksLoading ? <ActivityIndicator color="#2563EB" style={styles.loading} /> : error ? <View style={styles.errorState}><Text style={styles.error}>{error}</Text><TouchableOpacity style={styles.retryButton} onPress={() => refreshSprints(workspaceId, projectId)}><Text style={styles.buttonText}>Try again</Text></TouchableOpacity></View> : backlog.length ? backlog.map((task) => <TouchableOpacity key={task.id} style={styles.card} onPress={() => navigation.navigate('TaskDetails', { taskId: task.id, projectId, workspaceId, currentUserId: effectiveUserId })}><Text style={styles.taskTitle}>{task.title}</Text><View style={styles.meta}><TaskStatusBadge status={task.status} /><PriorityIndicator priority={task.priority} /></View><Text style={styles.assignee}>{task.assignee?.name || 'Unknown assignee'}</Text></TouchableOpacity>) : <View style={styles.empty}><Text style={styles.emptyTitle}>Backlog is empty</Text><Text style={styles.emptyText}>All Project tasks are assigned to a Sprint, or there are no tasks yet.</Text></View>}
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: '#F5F7FB' }, content: { padding: 22, paddingBottom: 30 }, backButton: { alignSelf: 'flex-start', marginBottom: 20, backgroundColor: '#FFFFFF', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 }, backText: { color: '#5B5FEF', fontSize: 14, fontWeight: '800' }, method: { color: '#5B5FEF', fontSize: 11, fontWeight: '800', letterSpacing: 1 }, title: { color: '#101B3D', fontSize: 28, fontWeight: '800', marginTop: 5 }, subtitle: { color: '#71809D', fontSize: 14, marginTop: 6, marginBottom: 20 }, button: { height: 52, borderRadius: 14, backgroundColor: '#101B3D', alignItems: 'center', justifyContent: 'center', marginBottom: 10 }, buttonText: { color: '#FFFFFF', fontWeight: '800' }, secondaryButton: { height: 50, borderRadius: 14, backgroundColor: '#EEF0FF', borderWidth: 1, borderColor: '#D9DCFF', alignItems: 'center', justifyContent: 'center', marginBottom: 18 }, secondaryText: { color: '#5B5FEF', fontWeight: '800' }, card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6EAF2', borderRadius: 18, padding: 16, marginBottom: 10 }, taskTitle: { color: '#101B3D', fontSize: 16, fontWeight: '800' }, meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }, assignee: { color: '#71809D', fontSize: 12, marginTop: 9 }, empty: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 28, alignItems: 'center' }, emptyTitle: { color: '#101B3D', fontSize: 18, fontWeight: '800', marginBottom: 7 }, emptyText: { color: '#71809D', fontSize: 13, lineHeight: 19, textAlign: 'center' }, missing: { color: '#101B3D', textAlign: 'center', marginTop: 100, fontSize: 18, fontWeight: '800' }, loading: { marginVertical: 25 }, errorState: { alignItems: 'center', marginVertical: 20 }, error: { color: '#C5485B', backgroundColor: '#FFF0F2', padding: 13, borderRadius: 10 }, retryButton: { backgroundColor: '#5B5FEF', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10, marginTop: 12 } });
