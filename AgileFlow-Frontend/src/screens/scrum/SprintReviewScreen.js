import React, { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import PremiumButton from '../../components/common/PremiumButton';
import PremiumCard from '../../components/common/PremiumCard';
import { ScreenLayout, ScreenMessage } from '../../components/common/ScreenLayout';
import ProgressBar from '../../components/project/ProgressBar';
import { useSprint } from '../../context/SprintContext';
import useRefresh from '../../hooks/useRefresh';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { spacing } from '../../theme';

export default function SprintReviewScreen({ navigation, route }) {
  const { colors, typography } = useTheme();
  const styles = useStyles();
  const { projectId, workspaceId, sprintId, currentUserId } = route.params || {};
  const { sprints, loadReview, isLoading } = useSprint();
  const sprint = sprints.find((item) => item.id === Number(sprintId));
  const [review, setReview] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setError('');
    try { setReview(await loadReview(workspaceId, projectId, sprintId)); } catch (requestError) { setError(requestError?.message || 'Could not load the sprint review.'); }
  }, [loadReview, workspaceId, projectId, sprintId]);
  const { refreshing, onRefresh } = useRefresh(load);
  // Reloads on return, so a note saved in the retrospective shows up here.
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!sprint && !isLoading) return <ScreenMessage navigation={navigation} title="Sprint not found" message="It may have been removed." />;
  if (error && !review) return <ScreenMessage navigation={navigation} type="error" title="Could not load the review" message={error} onRetry={load} />;
  if (!sprint || !review) return <ScreenMessage navigation={navigation} type="loading" title="Loading review" />;

  return (
    <ScreenLayout navigation={navigation} eyebrow="Sprint review" title={sprint.name} refreshing={refreshing} onRefresh={onRefresh}>
      <PremiumCard style={styles.section}>
        <Text style={typography.eyebrow}>SPRINT GOAL</Text>
        <Text style={styles.goal}>{sprint.goal || 'No sprint goal provided.'}</Text>
        <ProgressBar progress={review.progressPercentage} label="Completed" />
        <View style={styles.stats}>
          <Stat value={review.totalTasks} label="Total" />
          <Stat value={review.completedTasks} label="Done" color={colors.success} />
          <Stat value={review.remainingTasks} label="Remaining" color={review.remainingTasks ? colors.warning : colors.text} />
        </View>
      </PremiumCard>
      <PremiumButton label="Burndown and statistics" icon="activity" variant="secondary" style={styles.section} onPress={() => navigation.navigate('ScrumStatistics', { projectId, workspaceId, sprintId, currentUserId })} />
      <PremiumCard style={styles.section}>
        <Text style={typography.section}>Retrospective</Text>
        <Text style={styles.note}>{review.retrospectiveNote || 'No retrospective note has been saved.'}</Text>
        <PremiumButton label="Open retrospective" icon="edit" variant="secondary" onPress={() => navigation.navigate('SprintRetrospective', { projectId, workspaceId, sprintId, currentUserId })} />
      </PremiumCard>
    </ScreenLayout>
  );
}

function Stat({ value, label, color }) {
  const { colors, typography } = useTheme();
  const styles = useStyles();
  return (
    <View accessible accessibilityLabel={`${value} ${label}`} style={styles.stat}>
      <Text style={[styles.statValue, { color: color || colors.text }]}>{value}</Text>
      <Text style={typography.caption}>{label}</Text>
    </View>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  section: { marginBottom: 14 },
  goal: { ...typography.body, color: colors.navySoft, marginTop: 4, marginBottom: spacing.md },
  stats: { flexDirection: 'row', marginTop: spacing.lg },
  stat: { flex: 1 },
  statValue: { ...typography.title, fontVariant: ['tabular-nums'] },
  note: { ...typography.body, color: colors.navySoft, marginTop: spacing.xs, marginBottom: spacing.md },
}));
