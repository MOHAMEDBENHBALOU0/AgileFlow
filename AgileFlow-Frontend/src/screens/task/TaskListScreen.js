import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import TaskStatusBadge from '../../components/task/TaskStatusBadge';
import { useTask } from '../../context/TaskContext';
import { useProject } from '../../context/ProjectContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAuthentication } from '../../context/AuthenticationContext';
import { canManageTasks, CURRENT_USER_ID } from '../../utils/taskPermissions';

const statuses = ['All', 'To Do', 'In Progress', 'In Review', 'Done'];
const priorities = ['All', 'Low', 'Medium', 'High'];

export default function TaskListScreen({ navigation, route }) {
  const { projectId, workspaceId, currentUserId = CURRENT_USER_ID } = route.params || {};
  const { getTasksByProject, refreshTasks, isLoading, error } = useTask();
  const { projects } = useProject();
  const { workspaces } = useWorkspace();
  const { user } = useAuthentication();
  const effectiveUserId = currentUserId ?? user?.id;
  const project = projects.find((item) => item.id === Number(projectId));
  const workspace = workspaces.find((item) => item.id === Number(workspaceId));
  const tasks = getTasksByProject(projectId);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [priority, setPriority] = useState('All');
  const [assignee, setAssignee] = useState('All');

  useEffect(() => { refreshTasks(workspaceId, projectId); }, [refreshTasks, workspaceId, projectId]);
  const filteredTasks = useMemo(() => tasks.filter((task) => (
    task.title.toLowerCase().includes(search.toLowerCase())
      && (status === 'All' || task.status === status)
      && (priority === 'All' || task.priority === priority)
      && (assignee === 'All' || task.assigneeId === Number(assignee))
  )), [tasks, search, status, priority, assignee]);

  if (!project || !workspace) return <SafeAreaView style={styles.container}><Text style={styles.missing}>Project not found.</Text></SafeAreaView>;

  return <SafeAreaView style={styles.container}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}><Text style={styles.backText}>‹ {project.name}</Text></TouchableOpacity>
    <Text style={styles.title}>Tasks</Text><Text style={styles.subtitle}>{workspace.name}</Text>
    {canManageTasks(workspace, effectiveUserId) ? <TouchableOpacity style={styles.createButton} onPress={() => navigation.navigate('CreateTask', { projectId, workspaceId, currentUserId: effectiveUserId })}><Text style={styles.createText}>+ Create Task</Text></TouchableOpacity> : null}
    <TextInput style={styles.search} value={search} onChangeText={setSearch} placeholder="Search tasks" placeholderTextColor="#9CA3AF" />
    <Text style={styles.filterLabel}>Status</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filters}>{statuses.map((item) => <TouchableOpacity key={item} style={[styles.filter, status === item && styles.selected]} onPress={() => setStatus(item)}><Text style={[styles.filterText, status === item && styles.selectedText]}>{item}</Text></TouchableOpacity>)}</ScrollView>
    <Text style={styles.filterLabel}>Priority</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filters}>{priorities.map((item) => <TouchableOpacity key={item} style={[styles.filter, priority === item && styles.selected]} onPress={() => setPriority(item)}><Text style={[styles.filterText, priority === item && styles.selectedText]}>{item}</Text></TouchableOpacity>)}</ScrollView>
    <Text style={styles.filterLabel}>Assignee</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filters}><TouchableOpacity style={[styles.filter, assignee === 'All' && styles.selected]} onPress={() => setAssignee('All')}><Text style={[styles.filterText, assignee === 'All' && styles.selectedText]}>All</Text></TouchableOpacity>{(workspace.members || []).map((member) => <TouchableOpacity key={member.id} style={[styles.filter, assignee === member.id && styles.selected]} onPress={() => setAssignee(member.id)}><Text style={[styles.filterText, assignee === member.id && styles.selectedText]}>{member.name}</Text></TouchableOpacity>)}</ScrollView>
    {isLoading ? <ActivityIndicator color="#2563EB" style={styles.state} /> : error ? <View style={styles.errorState}><Text style={styles.error}>{error}</Text><TouchableOpacity style={styles.retryButton} onPress={() => refreshTasks(workspaceId, projectId)}><Text style={styles.retryText}>Try again</Text></TouchableOpacity></View> : <><Text style={styles.count}>{filteredTasks.length} task{filteredTasks.length === 1 ? '' : 's'}</Text>{filteredTasks.length ? filteredTasks.map((task) => <View key={task.id} style={styles.card}><TouchableOpacity onPress={() => navigation.navigate('TaskDetails', { taskId: task.id, projectId, workspaceId, currentUserId: effectiveUserId })}><View style={styles.cardTop}><Text style={styles.taskTitle} numberOfLines={1}>{task.title}</Text><TaskStatusBadge status={task.status} /></View><Text style={styles.assignee}>{task.assignee?.name || 'Unknown assignee'}</Text><View style={styles.meta}><Text style={styles.metaText}>{task.priority} priority</Text><Text style={styles.metaText}>{task.startDate}</Text>{task.deadline ? <Text style={styles.metaText}>Due {task.deadline}</Text> : null}</View></TouchableOpacity><TouchableOpacity style={styles.attachmentsButton} onPress={() => navigation.navigate('TaskDetails', { taskId: task.id, projectId, workspaceId, currentUserId: effectiveUserId })}><Text style={styles.attachmentsButtonText}>📎 Attachments</Text></TouchableOpacity></View>) : <View style={styles.empty}><Text style={styles.emptyTitle}>{tasks.length ? 'No matching tasks' : 'No tasks yet'}</Text><Text style={styles.emptyText}>{tasks.length ? 'Try changing your search or filters.' : 'Create the first task for this Project.'}</Text></View>}</>}
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' }, content: { padding: 22, paddingBottom: 30 }, backButton: { alignSelf: 'flex-start', marginBottom: 24 }, backText: { color: '#2563EB', fontSize: 15, fontWeight: '600' }, title: { color: '#111827', fontSize: 28, fontWeight: 'bold' }, subtitle: { color: '#6B7280', marginTop: 5, marginBottom: 20 }, createButton: { height: 52, borderRadius: 12, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center', marginBottom: 15 }, createText: { color: '#FFFFFF', fontWeight: '700' }, search: { height: 50, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#FFFFFF', borderRadius: 12, paddingHorizontal: 14, color: '#111827', marginBottom: 13 }, filterLabel: { color: '#374151', fontSize: 13, fontWeight: '700', marginBottom: 7 }, filters: { marginBottom: 12 }, filter: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 11, paddingVertical: 8, marginRight: 7 }, selected: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' }, filterText: { color: '#4B5563', fontSize: 12 }, selectedText: { color: '#2563EB', fontWeight: '700' }, count: { color: '#9CA3AF', fontSize: 12, marginBottom: 10 }, card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, marginBottom: 11 }, cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, taskTitle: { flex: 1, color: '#111827', fontSize: 16, fontWeight: '700', marginRight: 8 }, assignee: { color: '#6B7280', fontSize: 13, marginTop: 9 }, meta: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 11 }, metaText: { color: '#2563EB', fontSize: 11, fontWeight: '600', marginRight: 12 }, attachmentsButton: { alignSelf: 'flex-start', marginTop: 12, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 9, backgroundColor: '#EFF6FF' }, attachmentsButtonText: { color: '#2563EB', fontSize: 12, fontWeight: '700' }, empty: { backgroundColor: '#FFFFFF', borderRadius: 18, alignItems: 'center', padding: 28, marginTop: 10 }, emptyTitle: { color: '#111827', fontSize: 18, fontWeight: '700', marginBottom: 7 }, emptyText: { color: '#6B7280', textAlign: 'center', fontSize: 13, lineHeight: 19 }, missing: { color: '#111827', textAlign: 'center', marginTop: 100, fontSize: 18, fontWeight: '700' }, state: { marginVertical: 25 }, errorState: { alignItems: 'center', marginVertical: 20 }, error: { color: '#B91C1C', backgroundColor: '#FEF2F2', borderRadius: 12, padding: 14 }, retryButton: { marginTop: 10, backgroundColor: '#2563EB', borderRadius: 10, paddingHorizontal: 18, paddingVertical: 10 }, retryText: { color: '#FFFFFF', fontWeight: '700' },
});
