import React, { useCallback } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import PersonAvatar from '../../components/common/PersonAvatar';
import Notice from '../../components/common/Notice';
import PremiumButton from '../../components/common/PremiumButton';
import PremiumCard from '../../components/common/PremiumCard';
import PressableScale from '../../components/common/PressableScale';
import { ScreenLayout } from '../../components/common/ScreenLayout';
import ScreenState from '../../components/common/ScreenState';
import SkeletonList from '../../components/common/Skeleton';
import WorkspaceCard from '../../components/workspace/WorkspaceCard';
import { useAuthentication } from '../../context/AuthenticationContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import useRefresh from '../../hooks/useRefresh';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { spacing } from '../../theme';

export default function WorkspaceDashboardScreen({ navigation }) {
  const { typography } = useTheme();
  const styles = useStyles();
  const { workspaces, maxWorkspaces, isLoading, error, refreshWorkspaces } = useWorkspace();
  const { user } = useAuthentication();
  const { refreshing, onRefresh } = useRefresh(refreshWorkspaces);
  const fullName = user?.fullName || user?.name || '';
  const firstName = fullName.split(' ')[0] || 'there';

  // Membership approvals happen on another device. Refresh whenever this
  // screen becomes visible so an approved member does not need to restart the
  // app or wait for an authentication state change.
  useFocusEffect(useCallback(() => {
    refreshWorkspaces();
  }, [refreshWorkspaces]));

  const header = (
    <View style={styles.header}>
      <View style={styles.greeting}>
        <Text accessibilityRole="header" style={typography.display} numberOfLines={1}>Hello, {firstName}</Text>
        <Text style={styles.subtitle}>Choose a workspace to get started.</Text>
      </View>
      <PressableScale accessibilityLabel="Open my profile" onPress={() => navigation.navigate('Profile')}>
        <PersonAvatar userId={user?.id} name={fullName} size={46} />
      </PressableScale>
    </View>
  );

  return (
    <ScreenLayout header={header} refreshing={refreshing} onRefresh={onRefresh}>
      <View style={styles.actions}>
        <PremiumButton label="Create" accessibilityLabel="Create workspace" icon="plus" style={styles.action} onPress={() => navigation.navigate('CreateWorkspace')} />
        <PremiumButton label="Join" accessibilityLabel="Join workspace" icon="key" variant="secondary" style={styles.action} onPress={() => navigation.navigate('JoinWorkspace')} />
      </View>

      <View style={styles.sectionHeader}>
        <Text style={typography.section}>Your workspaces</Text>
        <Text style={typography.caption}>{workspaces.length} of {maxWorkspaces}</Text>
      </View>

      {error && workspaces.length ? <Notice message={error} actionLabel="Try again" onAction={refreshWorkspaces} /> : null}
      {workspaces.length ? workspaces.map((workspace) => (
        <WorkspaceCard
          key={workspace.id}
          workspace={workspace}
          onPress={() => navigation.navigate('ProjectOverview', { workspaceId: workspace.id })}
          onChat={() => navigation.navigate('ChatHome', { workspaceId: workspace.id })}
        />
      )) : isLoading ? (
        <SkeletonList count={3} height={104} />
      ) : (
        <PremiumCard>
          {error
            ? <ScreenState type="error" title="Could not load workspaces" message={error} onRetry={refreshWorkspaces} />
            : <ScreenState icon="grid" title="No workspaces yet" message="Create a workspace for your team, or join one with a join code." />}
        </PremiumCard>
      )}
    </ScreenLayout>
  );
}

const useStyles = createStyles(({ typography }) => ({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: spacing.lg },
  greeting: { flex: 1 },
  subtitle: { ...typography.muted, fontSize: 14, marginTop: 3 },
  actions: { flexDirection: 'row', gap: 10, marginBottom: spacing.xl },
  action: { flex: 1 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
}));
