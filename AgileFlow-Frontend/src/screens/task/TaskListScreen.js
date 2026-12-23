import React, { useCallback, useEffect } from 'react';
import { Text } from 'react-native';
import IconButton from '../../components/common/IconButton';
import Notice from '../../components/common/Notice';
import PremiumCard from '../../components/common/PremiumCard';
import { ScreenLayout, ScreenMessage } from '../../components/common/ScreenLayout';
import ScreenState from '../../components/common/ScreenState';
import SkeletonList from '../../components/common/Skeleton';
import TaskCard from '../../components/task/TaskCard';
import TaskFilters from '../../components/task/TaskFilters';
import { useTask } from '../../context/TaskContext';
import useProjectScope from '../../hooks/useProjectScope';
import useRefresh from '../../hooks/useRefresh';
import useTaskFilters from '../../hooks/useTaskFilters';
import { createStyles } from '../../context/ThemeContext';

export default function TaskListScreen({ navigation, route }) {
  const styles = useStyles();
  const { projectId, workspaceId, project, workspace, effectiveUserId, canManage, isResolving } = useProjectScope(route);
  const { getTasksByProject, refreshTasks, isLoading, error } = useTask();
  const tasks = getTasksByProject(projectId);
  const { filteredTasks, clearFilters, ...filterProps } = useTaskFilters(tasks);
  const load = useCallback(() => refreshTasks(workspaceId, projectId), [refreshTasks, workspaceId, projectId]);
  const { refreshing, onRefresh } = useRefresh(load);
  useEffect(() => { load(); }, [load]);

  if (!project || !workspace) {
    return isResolving
      ? <ScreenMessage navigation={navigation} type="loading" title="Loading project" />
      : <ScreenMessage navigation={navigation} title="Project not found" message="It may have been removed, or you may no longer have access." />;
  }

  const params = { projectId, workspaceId, currentUserId: effectiveUserId };
  const create = () => navigation.navigate('CreateTask', params);
  const open = (task, extra) => navigation.navigate('TaskDetails', { ...params, taskId: task.id, ...extra });

  return (
    <ScreenLayout navigation={navigation} title="Tasks" subtitle={project.name} action={canManage ? { icon: 'plus', label: 'Create task', onPress: create } : undefined} refreshing={refreshing} onRefresh={onRefresh}>
      <TaskFilters {...filterProps} clearFilters={clearFilters} members={workspace.members} />
      {error && tasks.length ? <Notice message={error} actionLabel="Try again" onAction={load} /> : null}
      {tasks.length ? <Text style={styles.count}>{filteredTasks.length} {filteredTasks.length === 1 ? 'task' : 'tasks'}</Text> : null}
      {filteredTasks.length ? filteredTasks.map((task) => (
        <TaskCard key={task.id} task={task} onPress={() => open(task)}>
          <IconButton icon="paperclip" size={18} variant="plain" label={`Attachments of ${task.title}`} style={styles.attachments} onPress={() => open(task, { section: 'attachments' })} />
        </TaskCard>
      )) : isLoading && !tasks.length ? <SkeletonList count={4} height={112} /> : (
        <PremiumCard>
          {tasks.length ? (
            <ScreenState icon="search" title="No matching tasks" message="Try another search or clear the filters." actionLabel="Clear filters" actionVariant="secondary" onAction={clearFilters} />
          ) : error ? (
            <ScreenState type="error" title="Could not load tasks" message={error} onRetry={load} />
          ) : (
            <ScreenState icon="check-square" title="No tasks yet" message={canManage ? 'Create the first task for this project.' : 'Tasks appear here once an owner or admin creates them.'} actionLabel="Create task" actionIcon="plus" onAction={canManage ? create : undefined} />
          )}
        </PremiumCard>
      )}
    </ScreenLayout>
  );
}

const useStyles = createStyles(({ typography }) => ({
  count: { ...typography.caption, marginBottom: 10 },
  attachments: { marginVertical: -8, marginRight: -8 },
}));
