import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import TaskStatusBadge from '../../components/task/TaskStatusBadge';
import { useSprint } from '../../context/SprintContext';
import { useTask } from '../../context/TaskContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { canUpdateTaskStatus, CURRENT_USER_ID } from '../../utils/taskPermissions';

const columns = ['To Do', 'In Progress', 'In Review', 'Done'];

export default function SprintBoardScreen({ navigation, route }) {
  const { projectId, workspaceId, sprintId, currentUserId = CURRENT_USER_ID } = route.params || {};
  const { sprints } = useSprint(); const { tasks, updateTaskStatus } = useTask(); const { workspaces } = useWorkspace();
  const workspace = workspaces.find((item) => item.id === workspaceId); const sprint = sprints.find((item) => item.id === sprintId); const sprintTasks = sprint ? tasks.filter((task) => sprint.taskIds.includes(task.id)) : [];
  if (!workspace || !sprint) return <SafeAreaView style={styles.container}><Text style={styles.missing}>Sprint not found.</Text></SafeAreaView>;
  return <SafeAreaView style={styles.container}><View style={styles.header}><TouchableOpacity onPress={() => navigation.goBack()}><Text style={styles.backText}>‹ Sprint Backlog</Text></TouchableOpacity><Text style={styles.method}>SPRINT BOARD</Text></View><Text style={styles.title}>{sprint.name}</Text><ScrollView horizontal contentContainerStyle={styles.board} showsHorizontalScrollIndicator={false}>{columns.map((column) => { const columnTasks = sprintTasks.filter((task) => task.status === column); return <View key={column} style={styles.column}><Text style={styles.columnTitle}>{column} · {columnTasks.length}</Text>{columnTasks.length ? columnTasks.map((task) => <View key={task.id} style={styles.card}><TouchableOpacity onPress={() => navigation.navigate('TaskDetails', { taskId: task.id, projectId, workspaceId, currentUserId })}><Text style={styles.taskTitle}>{task.title}</Text><TaskStatusBadge status={task.status} /></TouchableOpacity>{canUpdateTaskStatus(task, workspace, currentUserId) ? <View>{columns.filter((next) => next !== task.status).map((next) => <TouchableOpacity key={next} onPress={() => updateTaskStatus(task.id, next)}><Text style={styles.move}>→ {next}</Text></TouchableOpacity>)}</View> : null}</View>) : <Text style={styles.empty}>No tasks</Text>}</View>; })}</ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: '#F8FAFC' }, header: { padding: 20, paddingBottom: 0, flexDirection: 'row', justifyContent: 'space-between' }, backText: { color: '#2563EB', fontSize: 15, fontWeight: '600' }, method: { color: '#2563EB', fontSize: 10, fontWeight: '800' }, title: { color: '#111827', fontSize: 27, fontWeight: 'bold', padding: 20 }, board: { paddingHorizontal: 20, paddingBottom: 25 }, column: { width: 245, backgroundColor: '#EAF0F8', borderRadius: 16, padding: 12, marginRight: 12, minHeight: 360 }, columnTitle: { color: '#374151', fontSize: 14, fontWeight: '800', marginBottom: 11 }, card: { backgroundColor: '#FFFFFF', borderRadius: 13, padding: 13, marginBottom: 9 }, taskTitle: { color: '#111827', fontSize: 14, fontWeight: '700', marginBottom: 9 }, move: { color: '#2563EB', fontSize: 10, fontWeight: '600', marginTop: 8 }, empty: { color: '#9CA3AF', textAlign: 'center', marginTop: 40, fontSize: 12 }, missing: { color: '#111827', textAlign: 'center', marginTop: 100, fontSize: 18, fontWeight: '700' },
});
