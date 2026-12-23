import React, { useCallback, useEffect } from 'react';
import { Text, View } from 'react-native';
import ListRow from '../../components/common/ListRow';
import Notice from '../../components/common/Notice';
import PremiumButton from '../../components/common/PremiumButton';
import PremiumCard from '../../components/common/PremiumCard';
import { ScreenLayout, ScreenMessage } from '../../components/common/ScreenLayout';
import ScreenState from '../../components/common/ScreenState';
import SkeletonList from '../../components/common/Skeleton';
import TaskCard from '../../components/task/TaskCard';
import { useSprint } from '../../context/SprintContext';
import { useTask } from '../../context/TaskContext';
import useProjectScope from '../../hooks/useProjectScope';
import useRefresh from '../../hooks/useRefresh';
import { selectBacklog } from '../../services/sprintService';
import { formatCalendarDate } from '../../utils/formatters';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { spacing } from '../../theme';

export default function ProductBacklogScreen({ navigation, route }) {
  const { typography } = useTheme();
  const styles = useStyles();
  const { projectId, workspaceId, project, workspace, effectiveUserId, canManage, isResolving } = useProjectScope(route);
  const { getTasksByProject, refreshTasks, isLoading: tasksLoading, error: tasksError } = useTask();
  const { getSprintsByProject, getActiveSprint, refreshSprints, isLoading, error: sprintsError } = useSprint();
  const sprints = getSprintsByProject(projectId);
  const completedSprints = sprints.filter((sprint) => sprint.status === 'Completed');
  const backlog = selectBacklog(getTasksByProject(projectId), sprints);
  const activeSprint = getActiveSprint(projectId);
  const load = useCallback(() => Promise.all([refreshTasks(workspaceId, projectId), refreshSprints(workspaceId, projectId)]), [refreshTasks, refreshSprints, workspaceId, projectId]);
  const { refreshing, onRefresh } = useRefresh(load);
  useEffect(() => { load(); }, [load]);

  if (!project || !workspace) {
    return isResolving
      ? <ScreenMessage navigation={navigation} type="loading" title="Loading project" />
      : <ScreenMessage navigation={navigation} title="Project not found" message="It may have been removed, or you may no longer have access." />;
  }

  const params = { projectId, workspaceId, currentUserId: effectiveUserId };
  const createTask = () => navigation.navigate('CreateTask', params);
  const error = sprintsError || tasksError;
  const hasNothing = !activeSprint && !backlog.length;
  const isFirstLoad = (isLoading || tasksLoading) && !refreshing && hasNothing;

  return (
    <ScreenLayout navigation={navigation} eyebrow="Scrum" title="Product backlog" subtitle={project.name} action={canManage ? { icon: 'plus', label: 'Create backlog task', onPress: createTask } : undefined} refreshing={refreshing} onRefresh={onRefresh}>
      {error && !hasNothing ? <Notice message={error} actionLabel="Try again" onAction={load} /> : null}
      {isFirstLoad ? <SkeletonList count={4} height={112} /> : error && hasNothing ? (
        <PremiumCard><ScreenState type="error" title="Could not load the backlog" message={error} onRetry={load} /></PremiumCard>
      ) : (
        <>
          <PremiumCard style={styles.sprint}>
            <Text style={typography.section}>{activeSprint ? activeSprint.name : 'No active sprint'}</Text>
            <Text style={styles.sprintText}>
              {activeSprint ? `${formatCalendarDate(activeSprint.startDate)} to ${formatCalendarDate(activeSprint.endDate)}` : canManage ? 'Pick backlog tasks and give the team a goal for the next 1 to 4 weeks.' : 'An owner or admin starts the next sprint.'}
            </Text>
            {activeSprint || canManage ? <PremiumButton
              label={activeSprint ? 'View active sprint' : 'Plan a sprint'}
              icon={activeSprint ? 'activity' : 'target'}
              onPress={() => navigation.navigate(activeSprint ? 'SprintBacklog' : 'SprintPlanning', { ...params, sprintId: activeSprint?.id })}
            /> : null}
          </PremiumCard>
          <View style={styles.heading}>
            <Text style={typography.section}>Backlog</Text>
            <Text style={typography.caption}>{backlog.length} not in a sprint</Text>
          </View>
          {backlog.length ? backlog.map((task) => (
            <TaskCard key={task.id} task={task} onPress={() => navigation.navigate('TaskDetails', { ...params, taskId: task.id })} />
          )) : (
            <PremiumCard>
              <ScreenState icon="layers" title="Backlog is empty" message="Every task is already in a sprint, or there are no tasks yet." actionLabel="Create task" actionIcon="plus" actionVariant="secondary" onAction={canManage ? createTask : undefined} />
            </PremiumCard>
          )}
          <Text style={styles.more}>Results</Text>
          <PremiumCard style={styles.list}>
            <ListRow icon="activity" title="Statistics" caption="Burndown, velocity and progress by member" last={!completedSprints.length} onPress={() => navigation.navigate('ScrumStatistics', params)} />
            {completedSprints.map((sprint, index) => (
              <ListRow key={sprint.id} icon="check-circle" tone="success" title={sprint.name} caption={`${sprint.completedTaskCount} of ${sprint.taskCount} tasks done`} last={index === completedSprints.length - 1} onPress={() => navigation.navigate('SprintReview', { ...params, sprintId: sprint.id })} />
            ))}
          </PremiumCard>
        </>
      )}
    </ScreenLayout>
  );
}

const useStyles = createStyles(({ typography }) => ({
  sprint: { marginBottom: spacing.lg },
  sprintText: { ...typography.muted, marginTop: 3, marginBottom: spacing.md },
  more: { ...typography.section, marginTop: spacing.md, marginBottom: 12 },
  list: { paddingVertical: 2 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
}));
