import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import PriorityIndicator from '../../components/project/PriorityIndicator';
import TaskStatusBadge from '../../components/task/TaskStatusBadge';
import { useProject } from '../../context/ProjectContext';
import { useTask } from '../../context/TaskContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { canUpdateTaskStatus, CURRENT_USER_ID } from '../../utils/taskPermissions';

const columns = ['To Do', 'In Progress', 'In Review', 'Done'];
const priorities = ['All', 'Low', 'Medium', 'High'];

export default function KanbanBoardScreen({ navigation, route }) {
  const { projectId, workspaceId, currentUserId = CURRENT_USER_ID } = route.params || {};
  const { projects } = useProject();
  const { workspaces } = useWorkspace();
  const { getTasksByProject, updateTaskStatus } = useTask();
  const project = projects.find((item) => item.id === projectId);
  const workspace = workspaces.find((item) => item.id === workspaceId);
  const tasks = getTasksByProject(projectId);
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState('All');
  const [assignee, setAssignee] = useState('All');
  const [status, setStatus] = useState('All');

  const filteredTasks = useMemo(() => tasks.filter((task) => task.title.toLowerCase().includes(search.toLowerCase()) && (priority === 'All' || task.priority === priority) && (assignee === 'All' || task.assigneeId === assignee) && (status === 'All' || task.status === status)), [tasks, search, priority, assignee, status]);

  if (!project || !workspace) return <SafeAreaView style={styles.container}><Text style={styles.missing}>Project not found.</Text></SafeAreaView>;

  return <SafeAreaView style={styles.container}>
    <View style={styles.header}><TouchableOpacity onPress={() => navigation.goBack()}><Text style={styles.backText}>‹ {project.name}</Text></TouchableOpacity><Text style={styles.method}>KANBAN</Text></View>
    <Text style={styles.title}>Kanban Board</Text>
    <TextInput style={styles.search} value={search} onChangeText={setSearch} placeholder="Search tasks" placeholderTextColor="#9CA3AF" />
    <View style={styles.filterRow}>{priorities.map((item) => <TouchableOpacity key={item} style={[styles.filter, priority === item && styles.selected]} onPress={() => setPriority(item)}><Text style={[styles.filterText, priority === item && styles.selectedText]}>{item}</Text></TouchableOpacity>)}</View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.assignees}>{[<TouchableOpacity key="All" style={[styles.filter, assignee === 'All' && styles.selected]} onPress={() => setAssignee('All')}><Text style={[styles.filterText, assignee === 'All' && styles.selectedText]}>All assignees</Text></TouchableOpacity>, ...(workspace.members || []).map((member) => <TouchableOpacity key={member.id} style={[styles.filter, assignee === member.id && styles.selected]} onPress={() => setAssignee(member.id)}><Text style={[styles.filterText, assignee === member.id && styles.selectedText]}>{member.name}</Text></TouchableOpacity>)]}</ScrollView>
    <View style={styles.statusFilters}>{['All', ...columns].map((item) => <TouchableOpacity key={item} onPress={() => setStatus(item)}><Text style={[styles.statusFilter, status === item && styles.activeStatusFilter]}>{item}</Text></TouchableOpacity>)}</View>
    <ScrollView horizontal contentContainerStyle={styles.board} showsHorizontalScrollIndicator={false}>
      {columns.filter((column) => status === 'All' || status === column).map((column) => {
        const columnTasks = filteredTasks.filter((task) => task.status === column);
        return <View key={column} style={styles.column}><View style={styles.columnHeader}><Text style={styles.columnTitle}>{column}</Text><Text style={styles.columnCount}>{columnTasks.length}</Text></View>{columnTasks.length ? columnTasks.map((task) => { const member = workspace.members?.find((item) => item.id === task.assigneeId); return <View key={task.id} style={styles.card}><TouchableOpacity onPress={() => navigation.navigate('TaskDetails', { taskId: task.id, projectId, workspaceId, currentUserId })}><Text style={styles.taskTitle}>{task.title}</Text><View style={styles.badges}><TaskStatusBadge status={task.status} /><PriorityIndicator priority={task.priority} /></View><Text style={styles.assignee}>{member?.name || 'Unknown assignee'}</Text>{task.deadline ? <Text style={styles.deadline}>Due {task.deadline}</Text> : null}</TouchableOpacity>{canUpdateTaskStatus(task, workspace, currentUserId) ? <View style={styles.moveRow}>{columns.filter((nextStatus) => nextStatus !== task.status).map((nextStatus) => <TouchableOpacity key={nextStatus} onPress={() => updateTaskStatus(task.id, nextStatus)}><Text style={styles.moveText}>→ {nextStatus}</Text></TouchableOpacity>)}</View> : null}</View>; }) : <Text style={styles.emptyColumn}>No tasks</Text>}</View>;
      })}
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: '#F8FAFC' }, header: { paddingHorizontal: 20, paddingTop: 9, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, backText: { color: '#2563EB', fontSize: 15, fontWeight: '600' }, method: { color: '#2563EB', fontSize: 11, fontWeight: '800', letterSpacing: 1 }, title: { color: '#111827', fontSize: 28, fontWeight: 'bold', paddingHorizontal: 20, marginTop: 22, marginBottom: 15 }, search: { height: 48, marginHorizontal: 20, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, backgroundColor: '#FFFFFF', paddingHorizontal: 13, color: '#111827' }, filterRow: { flexDirection: 'row', paddingHorizontal: 20, marginTop: 12 }, assignees: { marginTop: 9, paddingLeft: 20, maxHeight: 40 }, filter: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 9, paddingHorizontal: 10, paddingVertical: 7, marginRight: 6 }, selected: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' }, filterText: { color: '#4B5563', fontSize: 11 }, selectedText: { color: '#2563EB', fontWeight: '700' }, statusFilters: { flexDirection: 'row', paddingHorizontal: 20, marginTop: 11, marginBottom: 8 }, statusFilter: { color: '#6B7280', fontSize: 11, fontWeight: '600', marginRight: 12 }, activeStatusFilter: { color: '#2563EB' }, board: { paddingHorizontal: 20, paddingBottom: 25 }, column: { width: 255, backgroundColor: '#EAF0F8', borderRadius: 16, padding: 12, marginRight: 12, minHeight: 350 }, columnHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }, columnTitle: { color: '#374151', fontWeight: '800', fontSize: 14 }, columnCount: { color: '#6B7280', fontSize: 12 }, card: { backgroundColor: '#FFFFFF', borderRadius: 13, padding: 13, marginBottom: 9 }, taskTitle: { color: '#111827', fontSize: 14, fontWeight: '700', lineHeight: 19 }, badges: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }, assignee: { color: '#6B7280', fontSize: 12, marginTop: 9 }, deadline: { color: '#2563EB', fontSize: 11, marginTop: 6 }, moveRow: { borderTopWidth: 1, borderTopColor: '#F3F4F6', marginTop: 10, paddingTop: 8 }, moveText: { color: '#2563EB', fontSize: 10, fontWeight: '600', marginBottom: 4 }, emptyColumn: { color: '#9CA3AF', fontSize: 12, textAlign: 'center', marginTop: 40 }, missing: { color: '#111827', textAlign: 'center', marginTop: 100, fontSize: 18, fontWeight: '700' },
});
