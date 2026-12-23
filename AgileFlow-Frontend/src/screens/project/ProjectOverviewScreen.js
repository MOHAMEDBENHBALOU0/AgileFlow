import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AppIcon from '../../components/common/AppIcon';
import Avatar from '../../components/common/Avatar';
import ListRow from '../../components/common/ListRow';
import PremiumCard from '../../components/common/PremiumCard';
import { ScreenLayout, ScreenMessage } from '../../components/common/ScreenLayout';
import ScreenState from '../../components/common/ScreenState';
import SkeletonList from '../../components/common/Skeleton';
import PriorityIndicator from '../../components/project/PriorityIndicator';
import ProgressBar from '../../components/project/ProgressBar';
import StatusBadge from '../../components/project/StatusBadge';
import { useAuthentication } from '../../context/AuthenticationContext';
import { useProject } from '../../context/ProjectContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import useRefresh from '../../hooks/useRefresh';
import { formatCalendarDate } from '../../utils/formatters';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { radii, spacing } from '../../theme';

export default function ProjectOverviewScreen({ navigation, route }) {
  const { gradients } = useTheme();
  const styles = useStyles();
  const workspaceId = route.params?.workspaceId;
  const { workspaces, listMembers, isLoading: workspacesLoading } = useWorkspace();
  const { user } = useAuthentication();
  const { getProjectForWorkspace, isLoading, error, refreshProjects } = useProject();
  const workspace = workspaces.find((item) => Number(item.id) === Number(workspaceId));
  const project = getProjectForWorkspace(workspaceId);
  const [permissionsReady, setPermissionsReady] = useState(false);
  const reload = useCallback(() => refreshProjects(workspaceId), [refreshProjects, workspaceId]);
  const { refreshing, onRefresh } = useRefresh(reload);
  useFocusEffect(useCallback(() => {
    let active = true;
    setPermissionsReady(false);
    listMembers(workspaceId).catch(() => {}).finally(() => { if (active) setPermissionsReady(true); });
    return () => { active = false; };
  }, [listMembers, workspaceId]));
  const membership = workspace?.members?.find((member) => Number(member.id) === Number(user?.id));
  const canManageProject = membership?.role === 'Owner' || membership?.role === 'Admin';

  if (!workspace) {
    return workspacesLoading
      ? <ScreenMessage navigation={navigation} type="loading" title="Loading workspace" />
      : <ScreenMessage navigation={navigation} title="Workspace not found" message="You may no longer have access to it." />;
  }

  const open = (name) => () => navigation.navigate(name, { projectId: project?.id, workspaceId });
  const teamRows = (
    <PremiumCard style={styles.list}>
      <ListRow icon="users" title="Members" caption={`${workspace.memberCount} ${workspace.memberCount === 1 ? 'person' : 'people'} in this workspace`} onPress={() => navigation.navigate('WorkspaceMembers', { workspaceId })} />
      <ListRow icon="message-circle" title="Team chat" caption="Group and private conversations" onPress={() => navigation.navigate('ChatHome', { workspaceId })} />
      <ListRow icon="settings" title="Workspace settings" caption={canManageProject ? 'Members, invitations and deletion' : 'Members and details'} last onPress={() => navigation.navigate('WorkspaceSettings', { workspaceId })} />
    </PremiumCard>
  );

  return (
    <ScreenLayout
      navigation={navigation}
      title={project?.name || workspace.name}
      subtitle={project ? workspace.name : undefined}
      action={project && canManageProject ? { icon: 'edit', label: 'Edit project', onPress: open('EditProject') } : undefined}
      refreshing={refreshing}
      onRefresh={onRefresh}
    >
      {project ? (
        <>
          <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
            <View style={styles.heroTop}>
              <Avatar name={project.name} uri={project.image} size={60} />
              <View style={styles.heroMeta}>
                <StatusBadge status={project.status} />
                <PriorityIndicator priority={project.priority} />
              </View>
            </View>
            <Text style={styles.description}>{project.description || 'No description provided.'}</Text>
            <ProgressBar progress={project.progress} />
            <View style={styles.dates}>
              <DateStat label="Start date" value={formatCalendarDate(project.startDate)} />
              <DateStat label="Deadline" value={formatCalendarDate(project.deadline, 'No deadline')} />
            </View>
          </LinearGradient>

          <Text style={styles.sectionTitle}>Work</Text>
          <PremiumCard style={styles.list}>
            <ListRow icon="columns" title="Kanban board" caption="Move work across four columns" onPress={open('KanbanBoard')} />
            <ListRow icon="activity" tone="violet" title="Scrum" caption="Backlog, sprints and reviews" onPress={open('ProductBacklog')} />
            <ListRow icon="zap" tone="success" title="Statistics" caption="Burndown, velocity and progress by member" onPress={open('ScrumStatistics')} />
            <ListRow icon="check-square" title="Tasks" caption="Search and filter every task" last onPress={open('TaskList')} />
          </PremiumCard>
          <Text style={styles.sectionTitle}>Team</Text>
          {teamRows}
        </>
      ) : isLoading || (!permissionsReady && !membership) ? (
        <SkeletonList count={3} height={110} />
      ) : error ? (
        <PremiumCard><ScreenState type="error" title="Could not load the project" message={error} onRetry={reload} /></PremiumCard>
      ) : (
        <>
          <PremiumCard style={styles.empty}>
            <ScreenState
              icon="folder"
              title="No project yet"
              message={canManageProject ? 'Create the project to start planning tasks and sprints.' : 'An owner or admin needs to create the project first.'}
              actionLabel="Create project"
              actionIcon="plus"
              onAction={canManageProject ? () => navigation.navigate('CreateProject', { workspaceId }) : undefined}
            />
          </PremiumCard>
          {teamRows}
        </>
      )}
    </ScreenLayout>
  );
}

function DateStat({ label, value }) {
  const { colors, typography } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.date}>
      <AppIcon name="calendar" size={17} color={colors.indigo} />
      <View><Text style={typography.caption}>{label}</Text><Text style={styles.dateValue}>{value}</Text></View>
    </View>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  hero: { borderRadius: radii.lg, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.borderStrong, padding: spacing.lg },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroMeta: { flex: 1, gap: 8, alignItems: 'flex-start' },
  description: { ...typography.body, color: colors.navySoft, marginTop: spacing.md, marginBottom: spacing.lg },
  dates: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg },
  date: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  dateValue: { ...typography.strong, fontSize: 14 },
  sectionTitle: { ...typography.section, marginTop: spacing.lg, marginBottom: spacing.sm },
  list: { paddingVertical: 4 },
  empty: { marginBottom: 14 },
}));
