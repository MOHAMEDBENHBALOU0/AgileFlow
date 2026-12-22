import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ProjectForm from '../../components/project/ProjectForm';
import { useProject } from '../../context/ProjectContext';
import { isValidDate } from '../../utils/projectProgress';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAuthentication } from '../../context/AuthenticationContext';

export default function EditProjectScreen({ navigation, route }) {
  const { projects, updateProject, uploadProjectImage, isMutating } = useProject();
  const project = projects.find((item) => Number(item.id) === Number(route.params?.projectId));
  const { workspaces, listMembers } = useWorkspace();
  const { user } = useAuthentication();
  const workspace = workspaces.find((item) => Number(item.id) === Number(route.params?.workspaceId || project?.workspaceId));
  const membership = workspace?.members?.find((member) => Number(member.id) === Number(user?.id));
  const canManageProject = membership?.role === 'Owner' || membership?.role === 'Admin';
  const [permissionsReady, setPermissionsReady] = useState(false);
  useFocusEffect(useCallback(() => {
    let active = true;
    setPermissionsReady(false);
    if (workspace?.id) listMembers(workspace.id).catch(() => {}).finally(() => { if (active) setPermissionsReady(true); });
    else setPermissionsReady(true);
    return () => { active = false; };
  }, [listMembers, workspace?.id]));
  const [values, setValues] = useState(project ? {
    name: project.name, description: project.description || '', image: project.image || '', startDate: project.startDate, deadline: project.deadline || '', status: project.status, priority: project.priority,
  } : null);
  const [error, setError] = useState('');
  const [imageAsset, setImageAsset] = useState(null);

  if (!project || !values) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.missing}>Project not found.</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}><Text style={styles.backText}>Go Back</Text></TouchableOpacity>
      </SafeAreaView>
    );
  }

  if (!permissionsReady || !canManageProject) {
    return <SafeAreaView style={styles.container}><Text style={styles.missing}>Only Owner/Admin can edit a Project.</Text><TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}><Text style={styles.backText}>Go Back</Text></TouchableOpacity></SafeAreaView>;
  }

  const setValue = (key, value) => {
    setValues((current) => ({ ...current, [key]: value }));
    setError('');
  };

  const handleSave = async () => {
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

    const result = await updateProject(project.id, { ...values, image: imageAsset ? undefined : values.image, name: values.name.trim(), description: values.description.trim() });
    if (!result.success) {
      setError(result.error);
      return;
    }
    if (imageAsset) {
      const upload = await uploadProjectImage(project.id, imageAsset.uri, imageAsset.fileName || imageAsset.name || 'project.jpg', imageAsset.mimeType || imageAsset.type || 'image/jpeg');
      if (!upload.success) { setError(upload.error); return; }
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
          <ProjectForm values={values} setValue={setValue} onImageAssetChange={setImageAsset} error={error} submitLabel={isMutating ? 'Saving…' : 'Save Changes'} onSubmit={handleSave} onCancel={() => navigation.goBack()} />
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
