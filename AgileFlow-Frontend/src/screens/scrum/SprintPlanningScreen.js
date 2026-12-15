import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSprint, getSprintDurationInWeeks, isValidSprintDuration } from '../../context/SprintContext';
import { useTask } from '../../context/TaskContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { canManageTasks, CURRENT_USER_ID } from '../../utils/taskPermissions';
import { isValidDate } from '../../utils/projectProgress';

export default function SprintPlanningScreen({ navigation, route }) {
  const { projectId, workspaceId, currentUserId = CURRENT_USER_ID } = route.params || {};
  const { workspaces } = useWorkspace();
  const { getTasksByProject } = useTask();
  const { getTaskIdsInSprints, getActiveSprint, createSprint } = useSprint();
  const workspace = workspaces.find((item) => item.id === workspaceId);
  const backlog = getTasksByProject(projectId).filter((task) => !getTaskIdsInSprints(projectId).includes(task.id));
  const activeSprint = getActiveSprint(projectId);
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [error, setError] = useState('');
  const toggleTask = (taskId) => setSelectedIds((ids) => ids.includes(taskId) ? ids.filter((id) => id !== taskId) : [...ids, taskId]);
  if (!workspace || !canManageTasks(workspace, currentUserId)) return <SafeAreaView style={styles.container}><Text style={styles.missing}>Only Owner/Admin can plan Sprints.</Text><TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}><Text style={styles.backText}>Go Back</Text></TouchableOpacity></SafeAreaView>;
  const handleCreate = () => {
    if (activeSprint) return setError('Only one active Sprint is allowed per Project.');
    if (!name.trim()) return setError('Sprint name is required.');
    if (!isValidDate(startDate) || !isValidDate(endDate)) return setError('Enter valid dates in YYYY-MM-DD format.');
    if (endDate < startDate) return setError('End date cannot be before Start date.');
    if (!isValidSprintDuration(startDate, endDate)) return setError('Sprint duration must be between 1 and 4 weeks.');
    const result = createSprint({ projectId, name: name.trim(), goal: goal.trim(), startDate, endDate, taskIds: selectedIds });
    if (!result.success) return setError(result.error);
    navigation.replace('SprintBacklog', { projectId, workspaceId, sprintId: result.sprint.id, currentUserId });
  };
  return <SafeAreaView style={styles.container}><KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}><Text style={styles.backText}>‹ Back</Text></TouchableOpacity><Text style={styles.title}>Sprint Planning</Text><Text style={styles.subtitle}>Select backlog tasks for one shared Sprint.</Text><View style={styles.form}><Text style={styles.label}>Sprint Name *</Text><TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g. Release Sprint 1" placeholderTextColor="#9CA3AF" /><Text style={styles.label}>Goal</Text><TextInput style={[styles.input, styles.multiline]} value={goal} onChangeText={setGoal} placeholder="What should the team achieve?" placeholderTextColor="#9CA3AF" multiline /><Text style={styles.label}>Start Date *</Text><TextInput style={styles.input} value={startDate} onChangeText={setStartDate} placeholder="YYYY-MM-DD" placeholderTextColor="#9CA3AF" keyboardType="numbers-and-punctuation" maxLength={10} /><Text style={styles.label}>End Date *</Text><TextInput style={styles.input} value={endDate} onChangeText={setEndDate} placeholder="YYYY-MM-DD" placeholderTextColor="#9CA3AF" keyboardType="numbers-and-punctuation" maxLength={10} />{startDate && endDate && isValidSprintDuration(startDate, endDate) ? <Text style={styles.duration}>Duration: {getSprintDurationInWeeks(startDate, endDate)} week(s)</Text> : null}<Text style={styles.label}>Sprint Backlog Tasks</Text>{backlog.length ? backlog.map((task) => <TouchableOpacity key={task.id} style={[styles.task, selectedIds.includes(task.id) && styles.selectedTask]} onPress={() => toggleTask(task.id)}><Text style={[styles.taskText, selectedIds.includes(task.id) && styles.selectedText]}>{selectedIds.includes(task.id) ? '✓ ' : ''}{task.title}</Text><Text style={styles.taskStatus}>{task.status}</Text></TouchableOpacity>) : <Text style={styles.empty}>No unassigned backlog tasks.</Text>}{error ? <Text style={styles.error}>{error}</Text> : null}<TouchableOpacity style={styles.createButton} onPress={handleCreate}><Text style={styles.createText}>Create Sprint</Text></TouchableOpacity></View></ScrollView></KeyboardAvoidingView></SafeAreaView>;
}

const styles = StyleSheet.create({ flex: { flex: 1 }, container: { flex: 1, backgroundColor: '#F8FAFC' }, content: { padding: 22, paddingBottom: 30 }, backButton: { alignSelf: 'flex-start', marginBottom: 27 }, backText: { color: '#2563EB', fontSize: 15, fontWeight: '600' }, title: { color: '#111827', fontSize: 28, fontWeight: 'bold' }, subtitle: { color: '#6B7280', fontSize: 14, marginTop: 6, marginBottom: 24 }, form: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 20 }, label: { color: '#374151', fontSize: 14, fontWeight: '700', marginTop: 5, marginBottom: 8 }, input: { height: 51, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 11, paddingHorizontal: 13, color: '#111827', marginBottom: 16 }, multiline: { height: 78, paddingTop: 12, textAlignVertical: 'top' }, duration: { color: '#2563EB', fontSize: 12, fontWeight: '700', marginTop: -8, marginBottom: 15 }, task: { borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 10, padding: 12, marginBottom: 7 }, selectedTask: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' }, taskText: { color: '#374151', fontSize: 13, fontWeight: '600' }, selectedText: { color: '#2563EB' }, taskStatus: { color: '#9CA3AF', fontSize: 11, marginTop: 5 }, empty: { color: '#9CA3AF', fontSize: 13, marginBottom: 15 }, error: { color: '#B91C1C', fontSize: 13, marginTop: 10, marginBottom: 12 }, createButton: { height: 52, borderRadius: 12, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center', marginTop: 15 }, createText: { color: '#FFFFFF', fontWeight: '700' }, missing: { color: '#111827', textAlign: 'center', marginTop: 100, fontSize: 18, fontWeight: '700' },
});
