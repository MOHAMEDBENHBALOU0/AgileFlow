import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import IconButton from '../../components/common/IconButton';
import Notice from '../../components/common/Notice';
import PremiumButton from '../../components/common/PremiumButton';
import PremiumCard from '../../components/common/PremiumCard';
import { ScreenLayout, ScreenMessage } from '../../components/common/ScreenLayout';
import ScreenState from '../../components/common/ScreenState';
import ProgressBar from '../../components/project/ProgressBar';
import TaskCard from '../../components/task/TaskCard';
import { useDialog } from '../../context/DialogContext';
import { useSprint } from '../../context/SprintContext';
import { useTask } from '../../context/TaskContext';
import useProjectScope from '../../hooks/useProjectScope';
import useRefresh from '../../hooks/useRefresh';
import { formatCalendarDate } from '../../utils/formatters';
import { calculateProjectProgress } from '../../utils/projectProgress';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { spacing } from '../../theme';

export default function SprintBacklogScreen({ navigation, route }) {
  const { typography } = useTheme();
  const styles = useStyles();
  const { sprintId } = route.params || {};
  const { projectId, workspaceId, project, workspace, effectiveUserId, canManage, isResolving } = useProjectScope(route);
  const { tasks } = useTask();
  const { sprints, getSprintProgress, refreshSprints, loadSprintTasks, removeTaskFromSprint, completeSprint, isLoading, isMutating, error } = useSprint();
  const { confirm, toast } = useDialog();
  const [loadError, setLoadError] = useState('');
  const sprint = sprints.find((item) => item.id === Number(sprintId));
  const sprintTasks = sprint ? tasks.filter((task) => sprint.taskIds.includes(task.id)) : [];
  const load = useCallback(async () => {
    setLoadError('');
    try {
      await refreshSprints(workspaceId, projectId);
      await loadSprintTasks(workspaceId, projectId, sprintId);
    } catch (requestError) {
      setLoadError(requestError?.message || 'Could not load the sprint tasks.');
    }
  }, [refreshSprints, loadSprintTasks, workspaceId, projectId, sprintId]);
  const { refreshing, onRefresh } = useRefresh(load);
  useEffect(() => { load(); }, [load]);

  if (!project || !workspace || !sprint) {
    return isResolving || isLoading
      ? <ScreenMessage navigation={navigation} type="loading" title="Loading sprint" />
      : <ScreenMessage navigation={navigation} type={loadError || error ? 'error' : 'empty'} title={sprint ? 'Project not found' : 'Sprint not found'} message={loadError || error || 'It may have been removed.'} onRetry={load} />;
  }

  const params = { projectId, workspaceId, currentUserId: effectiveUserId };
  const open = (name) => () => navigation.navigate(name, { ...params, sprintId: sprint.id });
  // Local tasks are fresher than the last sprint response after a status change.
  const isCompleted = sprint.status === 'Completed';
  const progress = sprintTasks.length && !isCompleted ? calculateProjectProgress(sprintTasks) : getSprintProgress(sprint.id);

  const removeTask = async (task) => {
    if (!await confirm({ title: 'Remove from sprint?', message: `"${task.title}" goes back to the product backlog.`, confirmLabel: 'Remove', destructive: true })) return;
    const result = await removeTaskFromSprint(workspaceId, projectId, sprint.id, task.id);
    if (result.success) toast('Task moved to the backlog.');
    else toast(result.error, 'danger');
  };

  const finishSprint = async () => {
    const open = sprintTasks.filter((task) => task.status !== 'Done').length;
    const message = open
      ? `${open} unfinished ${open === 1 ? 'task goes' : 'tasks go'} back to the product backlog. A completed sprint cannot be reopened.`
      : 'Every task is done. A completed sprint cannot be reopened.';
    if (!await confirm({ title: `Complete ${sprint.name}?`, message, confirmLabel: 'Complete' })) return;
    const result = await completeSprint(workspaceId, projectId, sprint.id);
    if (!result.success) { toast(result.error, 'danger'); return; }
    toast('Sprint completed.');
    navigation.replace('SprintReview', { ...params, sprintId: sprint.id });
  };

  return (
    <ScreenLayout navigation={navigation} eyebrow="Sprint backlog" title={sprint.name} subtitle={`${formatCalendarDate(sprint.startDate)} to ${formatCalendarDate(sprint.endDate)}`} refreshing={refreshing} onRefresh={onRefresh}>
      <Notice message={loadError || error} actionLabel="Try again" onAction={load} />
      <PremiumCard>
        <Text style={typography.eyebrow}>SPRINT GOAL</Text>
        <Text style={styles.goal}>{sprint.goal || 'No sprint goal provided.'}</Text>
        <ProgressBar progress={progress} />
      </PremiumCard>
      <View style={styles.actions}>
        <PremiumButton label="Sprint board" icon="columns" style={styles.action} onPress={open('SprintBoard')} />
        <PremiumButton label="Review" icon="check-circle" variant="secondary" style={styles.action} onPress={open('SprintReview')} />
      </View>
      {canManage && sprint.status === 'Active' ? <PremiumButton label="Complete sprint" icon="flag" variant="outline" loading={isMutating} style={styles.complete} onPress={finishSprint} /> : null}
      <Text style={styles.heading}>Tasks ({sprintTasks.length})</Text>
      {sprintTasks.length ? sprintTasks.map((task) => (
        <TaskCard key={task.id} task={task} onPress={() => navigation.navigate('TaskDetails', { ...params, taskId: task.id })}>
          {canManage && !isCompleted ? <IconButton icon="x" size={18} variant="plain" label={`Remove ${task.title} from sprint`} disabled={isMutating} style={styles.remove} onPress={() => removeTask(task)} /> : null}
        </TaskCard>
      )) : (
        <PremiumCard><ScreenState icon="layers" title="No tasks in this sprint" message="Tasks picked during sprint planning appear here." /></PremiumCard>
      )}
    </ScreenLayout>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  goal: { ...typography.body, color: colors.navySoft, marginTop: 4, marginBottom: spacing.md },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14, marginBottom: spacing.lg },
  action: { flex: 1 },
  complete: { marginTop: -10, marginBottom: spacing.lg },
  heading: { ...typography.section, marginBottom: 12 },
  remove: { marginVertical: -8, marginRight: -8 },
}));
