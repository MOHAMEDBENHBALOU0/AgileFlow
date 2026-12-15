import React from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import PriorityIndicator from '../../components/project/PriorityIndicator';
import ProgressBar from '../../components/project/ProgressBar';
import StatusBadge from '../../components/project/StatusBadge';
import { useProject } from '../../context/ProjectContext';
import { useWorkspace } from '../../context/WorkspaceContext';

export default function ProjectOverviewScreen({ navigation, route }) {
  const workspaceId = route.params?.workspaceId;
  const { workspaces } = useWorkspace();
  const { getProjectForWorkspace } = useProject();
  const workspace = workspaces.find((item) => item.id === workspaceId);
  const project = getProjectForWorkspace(workspaceId);

  if (!workspace) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.emptyState}>
          <Text style={styles.emptyTitle}>Workspace not found</Text>
          <TouchableOpacity style={styles.button} onPress={() => navigation.goBack()}>
            <Text style={styles.buttonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>‹ {workspace.name}</Text>
        </TouchableOpacity>

        {project ? (
          <>
            <View style={styles.hero}>
              {project.image ? (
                <Image source={{ uri: project.image }} style={styles.projectImage} />
              ) : (
                <View style={styles.projectImagePlaceholder}><Text style={styles.placeholderText}>P</Text></View>
              )}
              <Text style={styles.workspaceLabel}>{workspace.name}</Text>
              <Text style={styles.title}>{project.name}</Text>
              <Text style={styles.description}>{project.description || 'No description provided.'}</Text>
            </View>

            <View style={styles.card}>
              <View style={styles.badges}>
                <StatusBadge status={project.status} />
                <PriorityIndicator priority={project.priority} />
              </View>
              <View style={styles.dates}>
                <View><Text style={styles.dateLabel}>Start date</Text><Text style={styles.dateValue}>{project.startDate}</Text></View>
                <View><Text style={styles.dateLabel}>Deadline</Text><Text style={styles.dateValue}>{project.deadline || 'Not set'}</Text></View>
              </View>
              <ProgressBar progress={project.progress} />
            </View>

            <TouchableOpacity style={styles.button} onPress={() => navigation.navigate('KanbanBoard', { projectId: project.id, workspaceId })}>
              <Text style={styles.buttonText}>Open Kanban Board</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondaryButton} onPress={() => navigation.navigate('ProductBacklog', { projectId: project.id, workspaceId })}>
              <Text style={styles.secondaryButtonText}>Open Scrum Workspace</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.tertiaryButton} onPress={() => navigation.navigate('TaskList', { projectId: project.id, workspaceId })}>
              <Text style={styles.secondaryButtonText}>Open Task List</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.tertiaryButton} onPress={() => navigation.navigate('EditProject', { projectId: project.id })}>
              <Text style={styles.secondaryButtonText}>Edit Project</Text>
            </TouchableOpacity>
          </>
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>No Project yet</Text>
            <Text style={styles.emptyText}>This Workspace can have one Project in AgileFlow V1.</Text>
            <TouchableOpacity style={styles.button} onPress={() => navigation.navigate('CreateProject', { workspaceId })}>
              <Text style={styles.buttonText}>Create Project</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { flexGrow: 1, padding: 22 },
  backButton: { alignSelf: 'flex-start', marginBottom: 25 },
  backText: { color: '#2563EB', fontSize: 15, fontWeight: '600' },
  hero: { alignItems: 'center', marginBottom: 24 },
  projectImage: { width: 92, height: 92, borderRadius: 24, marginBottom: 16 },
  projectImagePlaceholder: { width: 92, height: 92, borderRadius: 24, backgroundColor: '#DBEAFE', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  placeholderText: { color: '#2563EB', fontSize: 38, fontWeight: 'bold' },
  workspaceLabel: { color: '#2563EB', fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
  title: { color: '#111827', fontSize: 28, fontWeight: 'bold', textAlign: 'center', marginTop: 7 },
  description: { color: '#6B7280', fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 9 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 20, marginBottom: 16 },
  badges: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 },
  dates: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24 },
  dateLabel: { color: '#9CA3AF', fontSize: 12, marginBottom: 5 },
  dateValue: { color: '#374151', fontSize: 14, fontWeight: '600' },
  button: { height: 54, borderRadius: 12, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  secondaryButton: { height: 54, borderRadius: 12, borderWidth: 1, borderColor: '#BFDBFE', backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, marginTop: 10 },
  secondaryButtonText: { color: '#2563EB', fontSize: 15, fontWeight: '700' },
  tertiaryButton: { height: 54, borderRadius: 12, borderWidth: 1, borderColor: '#D1D5DB', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, marginTop: 10 },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyTitle: { color: '#111827', fontSize: 21, fontWeight: 'bold', marginBottom: 8, textAlign: 'center' },
  emptyText: { color: '#6B7280', fontSize: 14, lineHeight: 21, textAlign: 'center', marginBottom: 24 },
});
