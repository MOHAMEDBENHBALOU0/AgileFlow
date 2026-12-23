import React, { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Chips from '../../components/common/Chips';
import Notice from '../../components/common/Notice';
import PersonAvatar from '../../components/common/PersonAvatar';
import PremiumCard from '../../components/common/PremiumCard';
import { ScreenLayout, ScreenMessage } from '../../components/common/ScreenLayout';
import ScreenState from '../../components/common/ScreenState';
import ProgressBar from '../../components/project/ProgressBar';
import BurndownChart from '../../components/scrum/BurndownChart';
import VelocityChart from '../../components/scrum/VelocityChart';
import { useSprint } from '../../context/SprintContext';
import useProjectScope from '../../hooks/useProjectScope';
import useRefresh from '../../hooks/useRefresh';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { spacing } from '../../theme';

export default function ScrumStatisticsScreen({ navigation, route }) {
  const { typography } = useTheme();
  const styles = useStyles();
  const { projectId, workspaceId, project } = useProjectScope(route);
  const { getSprintsByProject, refreshSprints, loadStatistics } = useSprint();
  const [sprintId, setSprintId] = useState(route.params?.sprintId || null);
  const [statistics, setStatistics] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setError('');
    try { setStatistics(await loadStatistics(workspaceId, projectId, sprintId)); } catch (requestError) { setError(requestError?.message || 'Could not load the statistics.'); }
  }, [loadStatistics, workspaceId, projectId, sprintId]);
  const { refreshing, onRefresh } = useRefresh(load);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  useFocusEffect(useCallback(() => { refreshSprints(workspaceId, projectId); }, [refreshSprints, workspaceId, projectId]));

  if (!statistics) {
    return error
      ? <ScreenMessage navigation={navigation} type="error" title="Could not load the statistics" message={error} onRetry={load} />
      : <ScreenMessage navigation={navigation} type="loading" title="Loading statistics" />;
  }

  const { sprint, burndown, velocity, members } = statistics;
  const choices = getSprintsByProject(projectId).filter((item) => item.status !== 'Planned').map((item) => ({ value: item.id, label: item.name }));

  return (
    <ScreenLayout navigation={navigation} eyebrow="Scrum" title="Statistics" subtitle={project?.name} refreshing={refreshing} onRefresh={onRefresh}>
      <Notice message={error} actionLabel="Try again" onAction={load} />
      {choices.length > 1 ? <Chips scroll options={choices} value={sprintId || sprint?.id} onChange={setSprintId} style={styles.choices} /> : null}

      <PremiumCard style={styles.section}>
        <Text style={typography.section}>Burndown</Text>
        {sprint ? <Text style={typography.caption}>{sprint.name}</Text> : null}
        {sprint && sprint.taskCount ? <BurndownChart points={burndown} /> : (
          <ScreenState icon="activity" title={sprint ? 'No tasks in this sprint' : 'No sprint yet'} message={sprint ? 'Add tasks to the sprint to follow the work left.' : 'The chart appears when the first sprint starts.'} />
        )}
      </PremiumCard>

      <PremiumCard style={styles.section}>
        <Text style={typography.section}>Velocity</Text>
        {velocity.sprints.length ? (
          <>
            <Text style={styles.summary}>{velocity.average} tasks done per sprint on average.</Text>
            <VelocityChart sprints={velocity.sprints} />
          </>
        ) : <ScreenState icon="zap" title="No completed sprint yet" message="Complete a sprint to see how much the team finishes." />}
      </PremiumCard>

      <PremiumCard>
        <Text style={typography.section}>Progress by member</Text>
        <Text style={styles.summary}>All tasks of the project.</Text>
        {members.map((member) => (
          <View key={member.id} style={styles.member}>
            <PersonAvatar userId={member.id} avatarUrl={member.avatarUrl} name={member.name} size={36} />
            <View style={styles.memberCopy}>
              {member.taskCount ? (
                <>
                  <ProgressBar progress={member.progressPercentage} label={member.name} />
                  <Text style={styles.caption}>{member.completedTaskCount} of {member.taskCount} done{member.activeTaskCount ? `, ${member.activeTaskCount} in progress` : ''}</Text>
                </>
              ) : <><Text style={typography.label}>{member.name}</Text><Text style={typography.caption}>No tasks assigned</Text></>}
            </View>
          </View>
        ))}
      </PremiumCard>
    </ScreenLayout>
  );
}

const useStyles = createStyles(({ typography }) => ({
  choices: { marginBottom: spacing.md },
  section: { marginBottom: 14 },
  summary: { ...typography.muted, marginTop: 3, marginBottom: spacing.md },
  member: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: spacing.md },
  memberCopy: { flex: 1 },
  caption: { ...typography.caption, marginTop: 5 },
}));
