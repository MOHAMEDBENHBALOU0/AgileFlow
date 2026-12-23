import React, { useCallback, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import AppScreen from '../../components/common/AppScreen';
import Notice from '../../components/common/Notice';
import ScreenHeader from '../../components/common/ScreenHeader';
import { ScreenMessage } from '../../components/common/ScreenLayout';
import ScreenState from '../../components/common/ScreenState';
import SkeletonList from '../../components/common/Skeleton';
import TaskBoard from '../../components/task/TaskBoard';
import TaskFilters from '../../components/task/TaskFilters';
import { taskStatuses } from '../../components/task/TaskStatusBadge';
import { useTask } from '../../context/TaskContext';
import useProjectScope from '../../hooks/useProjectScope';
import useRefresh from '../../hooks/useRefresh';
import useStatusChange from '../../hooks/useStatusChange';
import useTaskFilters from '../../hooks/useTaskFilters';
import { layout, spacing } from '../../theme';

export default function KanbanBoardScreen({ navigation, route }) {
  const { projectId, workspaceId, project, workspace, effectiveUserId, canManage, isResolving } = useProjectScope(route);
  const { getTasksByProject, refreshTasks, isLoading, error } = useTask();
  const { savingId, changeStatus } = useStatusChange(workspaceId, projectId);
  const tasks = getTasksByProject(projectId);
  const { filteredTasks, ...filterProps } = useTaskFilters(tasks);
  const { status } = filterProps.filters;
  const load = useCallback(() => refreshTasks(workspaceId, projectId), [refreshTasks, workspaceId, projectId]);
  const { refreshing, onRefresh } = useRefresh(load);
  useEffect(() => { load(); }, [load]);

  if (!project || !workspace) {
    return isResolving
      ? <ScreenMessage navigation={navigation} type="loading" title="Loading project" />
      : <ScreenMessage navigation={navigation} title="Project not found" message="It may have been removed, or you may no longer have access." />;
  }

  const params = { projectId, workspaceId, currentUserId: effectiveUserId };
  return (
    <AppScreen>
      <View style={styles.top}>
        <ScreenHeader
          navigation={navigation}
          title="Kanban board"
          subtitle={project.name}
          style={styles.header}
          action={canManage ? { icon: 'plus', label: 'Create task', onPress: () => navigation.navigate('CreateTask', params) } : undefined}
        />
        <TaskFilters {...filterProps} members={workspace.members} />
        {error && tasks.length ? <Notice message={error} actionLabel="Try again" onAction={load} /> : null}
      </View>
      {isLoading && !tasks.length ? <View style={styles.top}><SkeletonList count={3} height={112} /></View>
        : error && !tasks.length ? <ScreenState type="error" title="Could not load the board" message={error} onRetry={load} />
          : (
            <TaskBoard
              tasks={filteredTasks}
              columns={status === 'All' ? taskStatuses : [status]}
              workspace={workspace}
              userId={effectiveUserId}
              savingId={savingId}
              onMove={changeStatus}
              onOpen={(task) => navigation.navigate('TaskDetails', { ...params, taskId: task.id })}
              refreshing={refreshing}
              onRefresh={onRefresh}
            />
          )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: layout.gutter, paddingTop: spacing.md },
  header: { marginBottom: spacing.md },
});
