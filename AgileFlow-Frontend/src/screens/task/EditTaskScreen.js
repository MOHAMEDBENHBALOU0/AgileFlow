import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import TaskForm from '../../components/task/TaskForm';
import { useTask } from '../../context/TaskContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAuthentication } from '../../context/AuthenticationContext';
import { canManageTasks, CURRENT_USER_ID } from '../../utils/taskPermissions';
import { isValidDate } from '../../utils/projectProgress';

export default function EditTaskScreen({ navigation, route }) {
  const { taskId, projectId, workspaceId, currentUserId = CURRENT_USER_ID } = route.params || {};
  const { getTask, updateTask, isMutating } = useTask();
  const { workspaces } = useWorkspace();
  const { user } = useAuthentication();
  const workspace = workspaces.find((item) => item.id === Number(workspaceId));
  const task = getTask(taskId);
  const [values, setValues] = useState(task ? { title: task.title, description: task.description || '', priority: task.priority, status: task.status, assigneeId: task.assigneeId, startDate: task.startDate, deadline: task.deadline || '' } : null);
  const [error, setError] = useState('');
  const effectiveUserId = currentUserId ?? user?.id;

  if (!task || !workspace || !values) return <SafeAreaView style={styles.container}><Text style={styles.missing}>Task not found.</Text><TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}><Text style={styles.backText}>Go Back</Text></TouchableOpacity></SafeAreaView>;
  if (!canManageTasks(workspace, effectiveUserId)) return <SafeAreaView style={styles.container}><Text style={styles.missing}>You do not have permission to edit tasks.</Text><TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}><Text style={styles.backText}>Go Back</Text></TouchableOpacity></SafeAreaView>;
  const setValue = (key, value) => { setValues((current) => ({ ...current, [key]: value })); setError(''); };
  const handleSave = async () => {
    if (!values.title.trim()) return setError('Title is required.');
    if (!values.assigneeId) return setError('Select exactly one assignee.');
    if (!isValidDate(values.startDate)) return setError('Enter a valid Start Date in YYYY-MM-DD format.');
    if (values.deadline && !isValidDate(values.deadline)) return setError('Enter a valid Deadline in YYYY-MM-DD format.');
    if (values.deadline && values.deadline < values.startDate) return setError('Deadline cannot be before the Start Date.');
    const result = await updateTask(task.id, { ...values, title: values.title.trim(), description: values.description.trim() }, Number(workspaceId), Number(projectId));
    if (!result.success) return setError(result.error);
    navigation.goBack();
  };
  return <SafeAreaView style={styles.container}><KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}><Text style={styles.backText}>‹ Back</Text></TouchableOpacity><Text style={styles.title}>Edit Task</Text><Text style={styles.subtitle}>Update task details and assignment.</Text><TaskForm values={values} members={workspace.members || []} setValue={setValue} error={error} submitLabel={isMutating ? 'Saving…' : 'Save Changes'} onSubmit={handleSave} onCancel={() => navigation.goBack()} /></ScrollView></KeyboardAvoidingView></SafeAreaView>;
}

const styles = StyleSheet.create({ flex: { flex: 1 }, container: { flex: 1, backgroundColor: '#F8FAFC' }, content: { padding: 22, paddingBottom: 30 }, backButton: { alignSelf: 'flex-start', marginBottom: 27 }, backText: { color: '#2563EB', fontSize: 15, fontWeight: '600' }, title: { color: '#111827', fontSize: 28, fontWeight: 'bold' }, subtitle: { color: '#6B7280', fontSize: 14, marginTop: 6, marginBottom: 24 }, missing: { color: '#111827', textAlign: 'center', marginTop: 100, fontSize: 18, fontWeight: '700' },
});
