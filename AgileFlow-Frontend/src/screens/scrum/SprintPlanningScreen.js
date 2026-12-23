import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import AppIcon from '../../components/common/AppIcon';
import DateField from '../../components/common/DateField';
import FormActions from '../../components/common/FormActions';
import Notice from '../../components/common/Notice';
import PremiumCard from '../../components/common/PremiumCard';
import PressableScale from '../../components/common/PressableScale';
import { ScreenLayout, ScreenMessage } from '../../components/common/ScreenLayout';
import SkeletonList from '../../components/common/Skeleton';
import TextField from '../../components/common/TextField';
import { useDialog } from '../../context/DialogContext';
import { getSprintDurationInWeeks, isValidSprintDuration, useSprint } from '../../context/SprintContext';
import { useTask } from '../../context/TaskContext';
import useActionFeedback from '../../hooks/useActionFeedback';
import useProjectScope from '../../hooks/useProjectScope';
import { selectBacklog } from '../../services/sprintService';
import { isValidDate } from '../../utils/projectProgress';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { radii, spacing } from '../../theme';

export default function SprintPlanningScreen({ navigation, route }) {
  const { colors, typography } = useTheme();
  const styles = useStyles();
  const { projectId, workspaceId, project, workspace, effectiveUserId, canManage, isResolving } = useProjectScope(route);
  const { getTasksByProject, refreshTasks, isLoading: tasksLoading, error: tasksError } = useTask();
  const { getSprintsByProject, getActiveSprint, refreshSprints, createSprint, addTaskToSprint, isLoading, isMutating } = useSprint();
  const { toast } = useDialog();
  const [feedback, showFeedback] = useActionFeedback();
  const backlog = selectBacklog(getTasksByProject(projectId), getSprintsByProject(projectId));
  const activeSprint = getActiveSprint(projectId);
  const [values, setValues] = useState({ name: '', goal: '', startDate: '', endDate: '' });
  const [selectedIds, setSelectedIds] = useState([]);
  const [errors, setErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  useEffect(() => { refreshTasks(workspaceId, projectId); refreshSprints(workspaceId, projectId); }, [refreshTasks, refreshSprints, workspaceId, projectId]);

  if (!workspace && isResolving) return <ScreenMessage navigation={navigation} type="loading" title="Loading project" />;
  if (!workspace || !canManage) return <ScreenMessage navigation={navigation} type="locked" title="You cannot plan sprints here" message="Only a workspace owner or admin can plan sprints." />;

  const set = (key) => (value) => { setValues((current) => ({ ...current, [key]: value })); setErrors({}); };
  const toggleTask = (taskId) => setSelectedIds((ids) => (ids.includes(taskId) ? ids.filter((id) => id !== taskId) : [...ids, taskId]));
  const { name, goal, startDate, endDate } = values;
  const hasValidDuration = isValidSprintDuration(startDate, endDate);

  const validate = () => {
    if (activeSprint) return { form: 'This project already has an active sprint. Complete it before starting the next one.' };
    if (!name.trim()) return { name: 'Sprint name is required.' };
    if (!isValidDate(startDate)) return { startDate: 'Choose a start date.' };
    if (!isValidDate(endDate)) return { endDate: 'Choose an end date.' };
    if (endDate < startDate) return { endDate: 'The end date cannot be before the start date.' };
    if (!hasValidDuration) return { endDate: 'A sprint lasts between 1 and 4 weeks.' };
    return null;
  };

  const handleCreate = async () => {
    const problem = validate();
    setErrors(problem || {});
    if (problem) return;

    setIsSaving(true);
    const result = await createSprint(workspaceId, projectId, { name: name.trim(), goal: goal.trim(), startDate, endDate, status: 'Active' });
    if (!result.success) { setIsSaving(false); setErrors({ form: result.error }); showFeedback('error'); return; }

    // The sprint exists from here on, so a failed task must not block opening it.
    let assignmentError = '';
    for (const taskId of selectedIds) {
      const assignment = await addTaskToSprint(workspaceId, projectId, result.sprint.id, taskId);
      if (!assignment.success) { assignmentError = assignment.error; break; }
    }
    if (assignmentError) toast(`Sprint created, but some tasks were not added. ${assignmentError}`, 'danger');
    else toast('Sprint started.');
    navigation.replace('SprintBacklog', { projectId, workspaceId, sprintId: result.sprint.id, currentUserId: effectiveUserId });
  };

  return (
    <ScreenLayout form navigation={navigation} eyebrow="Scrum" title="Sprint planning" subtitle={project?.name}>
      <PremiumCard style={styles.section}>
        <TextField label="Sprint name" required value={name} onChangeText={set('name')} error={errors.name} placeholder="e.g. Release Sprint 1" />
        <TextField label="Goal" value={goal} onChangeText={set('goal')} placeholder="What should the team achieve?" multiline />
        <DateField label="Start date" required value={startDate} onChange={set('startDate')} error={errors.startDate} placeholder="Select start date" />
        <DateField label="End date" required value={endDate} onChange={set('endDate')} error={errors.endDate} placeholder="Select end date" />
        {hasValidDuration ? <Text style={styles.duration}>Duration: {getSprintDurationInWeeks(startDate, endDate)} {getSprintDurationInWeeks(startDate, endDate) === 1 ? 'week' : 'weeks'}</Text> : null}
      </PremiumCard>

      <View style={styles.heading}>
        <Text style={typography.section}>Sprint tasks</Text>
        <Text style={typography.caption}>{selectedIds.length} of {backlog.length} selected</Text>
      </View>
      {backlog.length ? backlog.map((task) => {
        const selected = selectedIds.includes(task.id);
        return (
          <PressableScale key={task.id} scaleTo={0.985} accessibilityRole="checkbox" accessibilityLabel={task.title} accessibilityState={{ checked: selected }} style={[styles.task, selected && styles.selected]} onPress={() => toggleTask(task.id)}>
            <AppIcon name={selected ? 'check-square' : 'square'} size={21} color={selected ? colors.indigo : colors.placeholder} />
            <View style={styles.taskCopy}>
              <Text style={typography.strong} numberOfLines={2}>{task.title}</Text>
              <Text style={typography.caption}>{task.status} · {task.priority} priority</Text>
            </View>
          </PressableScale>
        );
      }) : isLoading || tasksLoading ? <SkeletonList count={3} height={64} /> : tasksError ? <Notice message={tasksError} actionLabel="Try again" onAction={() => refreshTasks(workspaceId, projectId)} /> : <Text style={styles.empty}>No backlog tasks are waiting. You can start the sprint without tasks.</Text>}

      <View style={styles.footer}>
        <FormActions errors={errors} submitLabel="Start sprint" loadingLabel="Starting…" loading={isSaving || isMutating} feedback={feedback} onSubmit={handleCreate} onCancel={() => navigation.goBack()} />
      </View>
    </ScreenLayout>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  section: { marginBottom: spacing.lg, paddingBottom: 0 },
  duration: { ...typography.label, color: colors.indigo, marginTop: -4, marginBottom: spacing.md },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  task: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, borderCurve: 'continuous', backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 8 },
  selected: { borderColor: colors.accent, backgroundColor: colors.indigoSoft },
  taskCopy: { flex: 1 },
  empty: { ...typography.muted, marginBottom: spacing.sm },
  footer: { marginTop: spacing.md },
}));
