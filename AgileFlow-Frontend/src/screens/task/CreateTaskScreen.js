import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import TaskForm from '../../components/task/TaskForm';
import { useTask } from '../../context/TaskContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAuthentication } from '../../context/AuthenticationContext';
import { canManageTasks, CURRENT_USER_ID } from '../../utils/taskPermissions';
import { isValidDate } from '../../utils/projectProgress';

const initialValues = { title: '', description: '', priority: 'Medium', status: 'To Do', assigneeId: '', startDate: '', deadline: '' };

export default function CreateTaskScreen({ navigation, route }) {
  const { projectId, workspaceId, currentUserId = CURRENT_USER_ID } = route.params || {};
  const { createTask, isMutating } = useTask();
  const { workspaces } = useWorkspace();
  const { user } = useAuthentication();
  const workspace = workspaces.find((item) => item.id === Number(workspaceId));
  const effectiveUserId = currentUserId ?? user?.id;
  const [values, setValues] = useState(initialValues);
  const [error, setError] = useState('');
  const setValue = (key, value) => { setValues((current) => ({ ...current, [key]: value })); setError(''); };

  if (!workspace || !canManageTasks(workspace, effectiveUserId)) return <SafeAreaView style={styles.container}><Text style={styles.missing}>You do not have permission to create tasks.</Text><TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}><Text style={styles.backText}>Go Back</Text></TouchableOpacity></SafeAreaView>;

  const handleCreate = async () => {
    if (!values.title.trim()) return setError('Title is required.');
    if (!values.assigneeId) return setError('Select exactly one assignee.');
    if (!isValidDate(values.startDate)) return setError('Enter a valid Start Date in YYYY-MM-DD format.');
    if (values.deadline && !isValidDate(values.deadline)) return setError('Enter a valid Deadline in YYYY-MM-DD format.');
    if (values.deadline && values.deadline < values.startDate) return setError('Deadline cannot be before the Start Date.');
    const result = await createTask({ ...values, projectId: Number(projectId), workspaceId: Number(workspaceId), title: values.title.trim(), description: values.description.trim() });
    if (!result.success) return setError(result.error);
    navigation.goBack();
  };

  return <SafeAreaView style={styles.container}><KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}><Text style={styles.backText}>‹ Back</Text></TouchableOpacity><Text style={styles.title}>Create Task</Text><Text style={styles.subtitle}>Assign one Workspace member to this task.</Text><TaskForm values={values} members={workspace.members || []} setValue={setValue} error={error} submitLabel={isMutating ? 'Creating…' : 'Create'} onSubmit={handleCreate} onCancel={() => navigation.goBack()} /></ScrollView></KeyboardAvoidingView></SafeAreaView>;
}

const styles = StyleSheet.create({ flex: { flex: 1 }, container: { flex: 1, backgroundColor: '#F5F7FB' }, content: { padding: 22, paddingBottom: 30 }, backButton: { alignSelf: 'flex-start', marginBottom: 27, backgroundColor: '#FFFFFF', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 }, backText: { color: '#5B5FEF', fontSize: 14, fontWeight: '800' }, title: { color: '#101B3D', fontSize: 28, fontWeight: '800' }, subtitle: { color: '#71809D', fontSize: 14, marginTop: 6, marginBottom: 24 }, missing: { color: '#101B3D', textAlign: 'center', marginTop: 100, fontSize: 18, fontWeight: '800' },
});
