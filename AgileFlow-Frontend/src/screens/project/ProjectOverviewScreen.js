import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import PriorityIndicator from '../../components/project/PriorityIndicator';
import ProgressBar from '../../components/project/ProgressBar';
import StatusBadge from '../../components/project/StatusBadge';
import { useProject } from '../../context/ProjectContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAuthentication } from '../../context/AuthenticationContext';
import PremiumButton from '../../components/common/PremiumButton';
import PremiumCard from '../../components/common/PremiumCard';
import { colors, radii, spacing, typography } from '../../theme';

export default function ProjectOverviewScreen({ navigation, route }) {
  const workspaceId = route.params?.workspaceId;
  const { workspaces, listMembers } = useWorkspace();
  const { user } = useAuthentication();
  const { getProjectForWorkspace, isLoading, error, refreshProjects } = useProject();
  const workspace = workspaces.find((item) => Number(item.id) === Number(workspaceId));
  const project = getProjectForWorkspace(workspaceId);
  const [permissionsReady, setPermissionsReady] = useState(false);
  useFocusEffect(useCallback(() => {
    let active = true;
    setPermissionsReady(false);
    listMembers(workspaceId).catch(() => {}).finally(() => { if (active) setPermissionsReady(true); });
    return () => { active = false; };
  }, [listMembers, workspaceId]));
  const membership = workspace?.members?.find((member) => Number(member.id) === Number(user?.id));
  const canManageProject = permissionsReady && (membership?.role === 'Owner' || membership?.role === 'Admin');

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

        {isLoading && !project ? (
          <ActivityIndicator color="#2563EB" style={styles.loading} />
        ) : error && !project ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>Could not load Project</Text>
            <Text style={styles.emptyText}>{error}</Text>
            <TouchableOpacity style={styles.button} onPress={() => refreshProjects(workspaceId)}>
              <Text style={styles.buttonText}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : project ? (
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

            <PremiumCard style={styles.card}>
              <View style={styles.badges}>
                <StatusBadge status={project.status} />
                <PriorityIndicator priority={project.priority} />
              </View>
              <View style={styles.dates}>
                <View><Text style={styles.dateLabel}>Start date</Text><Text style={styles.dateValue}>{project.startDate}</Text></View>
                <View><Text style={styles.dateLabel}>Deadline</Text><Text style={styles.dateValue}>{project.deadline || 'Not set'}</Text></View>
              </View>
              <ProgressBar progress={project.progress} />
            </PremiumCard>

            <PremiumButton label="Open Kanban Board" onPress={() => navigation.navigate('KanbanBoard', { projectId: project.id, workspaceId })} />
            <PremiumButton label="Open Scrum Workspace" variant="secondary" style={styles.buttonGap} onPress={() => navigation.navigate('ProductBacklog', { projectId: project.id, workspaceId })} />
            <PremiumButton label="Open Task List" variant="ghost" style={styles.buttonGap} onPress={() => navigation.navigate('TaskList', { projectId: project.id, workspaceId })} />
            {canManageProject ? <PremiumButton label="Edit Project" variant="ghost" style={styles.buttonGap} onPress={() => navigation.navigate('EditProject', { projectId: project.id, workspaceId })} /> : null}
            <PremiumButton label="Workspace Members" variant="ghost" style={styles.buttonGap} onPress={() => navigation.navigate('WorkspaceMembers', { workspaceId })} />
          </>
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>No Project yet</Text>
            <Text style={styles.emptyText}>This Workspace can have one Project in AgileFlow V1.</Text>
            {canManageProject ? <TouchableOpacity style={styles.button} onPress={() => navigation.navigate('CreateProject', { workspaceId })}>
              <Text style={styles.buttonText}>Create Project</Text>
            </TouchableOpacity> : <Text style={styles.emptyText}>Only an Owner or Admin can create the Project.</Text>}
            <TouchableOpacity style={styles.tertiaryButton} onPress={() => navigation.navigate('WorkspaceMembers', { workspaceId })}>
              <Text style={styles.secondaryButtonText}>Workspace Members</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, padding: spacing.lg },
  backButton: { alignSelf: 'flex-start', marginBottom: 25 },
  backText: { color: colors.indigo, fontSize: 15, fontWeight: '800' },
  hero: { alignItems: 'center', marginBottom: 24 },
  projectImage: { width: 92, height: 92, borderRadius: 24, marginBottom: 16 },
  projectImagePlaceholder: { width: 92, height: 92, borderRadius: radii.lg, backgroundColor: colors.indigoSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  placeholderText: { color: colors.indigo, fontSize: 38, fontWeight: '800' },
  workspaceLabel: { color: colors.indigo, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
  title: { ...typography.display, textAlign: 'center', marginTop: 7 },
  description: { ...typography.muted, textAlign: 'center', marginTop: 9 },
  card: { padding: 20, marginBottom: 16 },
  badges: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 },
  dates: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24 },
  dateLabel: { color: '#9CA3AF', fontSize: 12, marginBottom: 5 },
  dateValue: { color: '#374151', fontSize: 14, fontWeight: '600' },
  buttonGap: { marginTop: 10 },
  button: { minHeight: 52, borderRadius: radii.md, backgroundColor: colors.indigo, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  buttonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyTitle: { color: '#111827', fontSize: 21, fontWeight: 'bold', marginBottom: 8, textAlign: 'center' },
  emptyText: { color: '#6B7280', fontSize: 14, lineHeight: 21, textAlign: 'center', marginBottom: 24 },
  loading: { marginTop: 60 },
});
