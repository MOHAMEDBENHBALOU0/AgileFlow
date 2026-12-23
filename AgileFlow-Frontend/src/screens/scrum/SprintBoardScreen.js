import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import AppScreen from '../../components/common/AppScreen';
import Notice from '../../components/common/Notice';
import ScreenHeader from '../../components/common/ScreenHeader';
import { ScreenMessage } from '../../components/common/ScreenLayout';
import ScreenState from '../../components/common/ScreenState';
import SkeletonList from '../../components/common/Skeleton';
import ProgressBar from '../../components/project/ProgressBar';
import TaskBoard from '../../components/task/TaskBoard';
import { useSprint } from '../../context/SprintContext';
import { useTask } from '../../context/TaskContext';
import useProjectScope from '../../hooks/useProjectScope';
import useRefresh from '../../hooks/useRefresh';
import useStatusChange from '../../hooks/useStatusChange';
import { calculateProjectProgress } from '../../utils/projectProgress';
import { layout, spacing } from '../../theme';

export default function SprintBoardScreen({ navigation, route }) {
  const { sprintId } = route.params || {};
  const { projectId, workspaceId, workspace, effectiveUserId, isResolving } = useProjectScope(route);
  const { tasks } = useTask();
  const { sprints, loadBoard, isLoading } = useSprint();
  const { savingId, changeStatus } = useStatusChange(workspaceId, projectId);
  const [error, setError] = useState('');
  const sprint = sprints.find((item) => item.id === Number(sprintId));
  const sprintTasks = sprint ? tasks.filter((task) => sprint.taskIds.includes(task.id)) : [];
  const load = useCallback(async () => {
    setError('');
    try { await loadBoard(workspaceId, projectId, sprintId); } catch (requestError) { setError(requestError?.message || 'Could not load the board.'); }
  }, [loadBoard, workspaceId, projectId, sprintId]);
  const { refreshing, onRefresh } = useRefresh(load);
  useEffect(() => { load(); }, [load]);

  if (!workspace || !sprint) {
    return isResolving || isLoading
      ? <ScreenMessage navigation={navigation} type="loading" title="Loading sprint" />
      : <ScreenMessage navigation={navigation} title="Sprint not found" message="It may have been removed." />;
  }

  return (
    <AppScreen>
      <View style={styles.top}>
        <ScreenHeader navigation={navigation} eyebrow="Sprint board" title={sprint.name} style={styles.header} />
        {sprintTasks.length ? <ProgressBar progress={calculateProjectProgress(sprintTasks)} style={styles.progress} /> : null}
        {error && sprintTasks.length ? <Notice message={error} actionLabel="Try again" onAction={load} /> : null}
      </View>
      {isLoading && !sprintTasks.length ? <View style={styles.top}><SkeletonList count={3} height={112} /></View>
        : error && !sprintTasks.length ? <ScreenState type="error" title="Could not load the board" message={error} onRetry={load} />
          : (
            <TaskBoard
              tasks={sprintTasks}
              workspace={workspace}
              userId={effectiveUserId}
              savingId={savingId}
              onMove={changeStatus}
              onOpen={(task) => navigation.navigate('TaskDetails', { taskId: task.id, projectId, workspaceId, currentUserId: effectiveUserId })}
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
  progress: { marginBottom: spacing.md },
});
