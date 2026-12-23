import React, { useCallback, useEffect } from 'react';
import { Text, View } from 'react-native';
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
import { formatCalendarDate } from '../../utils/formatters';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { spacing } from '../../theme';

export default function ProductBacklogScreen({ navigation, route }) {
  const { typography } = useTheme();
  const styles = useStyles();
  const { projectId, workspaceId, project, workspace, effectiveUserId, canManage, isResolving } = useProjectScope(route);
  const { getTasksByProject, refreshTasks, isLoading: tasksLoading, error: tasksError } = useTask();
  const { getTaskIdsInSprints, getActiveSprint, refreshSprints, isLoading, error: sprintsError } = useSprint();
  const assignedIds = getTaskIdsInSprints(projectId);
  const backlog = getTasksByProject(projectId).filter((task) => !assignedIds.includes(task.id));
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
          {canManage ? (
            <PremiumCard style={styles.sprint}>
              <Text style={typography.section}>{activeSprint ? activeSprint.name : 'No active sprint'}</Text>
              <Text style={styles.sprintText}>
                {activeSprint ? `${formatCalendarDate(activeSprint.startDate)} to ${formatCalendarDate(activeSprint.endDate)}` : 'Pick backlog tasks and give the team a goal for the next 1 to 4 weeks.'}
              </Text>
              <PremiumButton
                label={activeSprint ? 'View active sprint' : 'Plan a sprint'}
                icon={activeSprint ? 'activity' : 'target'}
                onPress={() => navigation.navigate(activeSprint ? 'SprintBacklog' : 'SprintPlanning', { ...params, sprintId: activeSprint?.id })}
              />
            </PremiumCard>
          ) : null}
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
        </>
      )}
    </ScreenLayout>
  );
}

const useStyles = createStyles(({ typography }) => ({
  sprint: { marginBottom: spacing.lg },
  sprintText: { ...typography.muted, marginTop: 3, marginBottom: spacing.md },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
}));
