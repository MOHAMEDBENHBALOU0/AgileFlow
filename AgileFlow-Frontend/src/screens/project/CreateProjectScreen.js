import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ProjectForm from '../../components/project/ProjectForm';
import { useProject } from '../../context/ProjectContext';
import { isValidDate } from '../../utils/projectProgress';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAuthentication } from '../../context/AuthenticationContext';

const initialValues = {
  name: '', description: '', image: '', startDate: '', deadline: '', status: 'Active', priority: 'Medium',
};

export default function CreateProjectScreen({ navigation, route }) {
  const workspaceId = route.params?.workspaceId;
  const { createProject, uploadProjectImage, getProjectForWorkspace, isMutating } = useProject();
  const { workspaces, listMembers } = useWorkspace();
  const { user } = useAuthentication();
  const workspace = workspaces.find((item) => Number(item.id) === Number(workspaceId));
  const membership = workspace?.members?.find((member) => Number(member.id) === Number(user?.id));
  const canManageProject = membership?.role === 'Owner' || membership?.role === 'Admin';
  const [permissionsReady, setPermissionsReady] = useState(false);
  useFocusEffect(useCallback(() => {
    let active = true;
    setPermissionsReady(false);
    listMembers(workspaceId).catch(() => {}).finally(() => { if (active) setPermissionsReady(true); });
    return () => { active = false; };
  }, [listMembers, workspaceId]));
  const [values, setValues] = useState(initialValues);
  const [imageAsset, setImageAsset] = useState(null);
  const [error, setError] = useState('');

  if (!workspace || !permissionsReady || !canManageProject) {
    return <SafeAreaView style={styles.container}><Text style={styles.missing}>Only Owner/Admin can create a Project.</Text><TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}><Text style={styles.backText}>Go Back</Text></TouchableOpacity></SafeAreaView>;
  }

  const setValue = (key, value) => {
    setValues((current) => ({ ...current, [key]: value }));
    setError('');
  };

  const handleCreate = async () => {
    if (getProjectForWorkspace(workspaceId)) {
      setError('This Workspace already has a Project.');
      return;
    }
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

    const result = await createProject({ ...values, image: imageAsset ? '' : values.image, workspaceId, name: values.name.trim(), description: values.description.trim() });
    if (!result.success) {
      setError(result.error);
      return;
    }
    if (imageAsset) {
      const upload = await uploadProjectImage(result.project.id, imageAsset.uri, imageAsset.fileName || imageAsset.name || 'project.jpg', imageAsset.mimeType || imageAsset.type || 'image/jpeg');
      if (!upload.success) { setError(upload.error); return; }
    }
    navigation.replace('ProjectOverview', { workspaceId });
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Text style={styles.backText}>‹ Back</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Create Project</Text>
          <Text style={styles.subtitle}>Every Workspace has one Project in V1.</Text>
          <ProjectForm values={values} setValue={setValue} onImageAssetChange={setImageAsset} error={error} submitLabel={isMutating ? 'Creating…' : 'Create'} onSubmit={handleCreate} onCancel={() => navigation.goBack()} />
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
});
