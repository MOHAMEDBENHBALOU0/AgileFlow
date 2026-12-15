import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ProjectForm from '../../components/project/ProjectForm';
import { useProject } from '../../context/ProjectContext';
import { isValidDate } from '../../utils/projectProgress';

export default function EditProjectScreen({ navigation, route }) {
  const { projects, updateProject } = useProject();
  const project = projects.find((item) => item.id === route.params?.projectId);
  const [values, setValues] = useState(project ? {
    name: project.name, description: project.description || '', image: project.image || '', startDate: project.startDate, deadline: project.deadline || '', status: project.status, priority: project.priority,
  } : null);
  const [error, setError] = useState('');

  if (!project || !values) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.missing}>Project not found.</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}><Text style={styles.backText}>Go Back</Text></TouchableOpacity>
      </SafeAreaView>
    );
  }

  const setValue = (key, value) => {
    setValues((current) => ({ ...current, [key]: value }));
    setError('');
  };

  const handleSave = () => {
    if (!values.name.trim()) {
      setError('Project Name is required.');
      return;
    }
    if (!isValidDate(values.startDate)) {
      setError('Enter a valid Start Date in YYYY-MM-DD format.');
      return;
    }
    if (values.deadline && !isValidDate(values.deadline)) {
      setError('Enter a valid Deadline in YYYY-MM-DD format.');
      return;
    }
    if (values.deadline && values.deadline < values.startDate) {
      setError('Deadline cannot be before the Start Date.');
      return;
    }

    const result = updateProject(project.id, { ...values, name: values.name.trim(), description: values.description.trim() });
    if (!result.success) {
      setError(result.error);
      return;
    }
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Text style={styles.backText}>‹ Back</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Edit Project</Text>
          <Text style={styles.subtitle}>Update your Project details.</Text>
          <ProjectForm values={values} setValue={setValue} error={error} submitLabel="Save Changes" onSubmit={handleSave} onCancel={() => navigation.goBack()} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { flexGrow: 1, padding: 22 },
  backButton: { alignSelf: 'flex-start', marginBottom: 28 },
  backText: { color: '#2563EB', fontSize: 15, fontWeight: '600' },
  title: { color: '#111827', fontSize: 28, fontWeight: 'bold' },
  subtitle: { color: '#6B7280', fontSize: 14, marginTop: 7, marginBottom: 25 },
  missing: { color: '#111827', fontSize: 20, fontWeight: 'bold', textAlign: 'center', marginTop: 100 },
});
