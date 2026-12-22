import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import WorkspaceCard from '../../components/workspace/WorkspaceCard';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAuthentication } from '../../context/AuthenticationContext';
import { useNotifications } from '../../context/NotificationContext';
import { useFocusEffect } from '@react-navigation/native';
import PremiumButton from '../../components/common/PremiumButton';
import { colors, radii, spacing, typography } from '../../theme';

export default function WorkspaceDashboardScreen({ navigation, route }) {
  const { workspaces, maxWorkspaces, isLoading, error, refreshWorkspaces } = useWorkspace();
  const { user, logout } = useAuthentication();
  const { unreadCount } = useNotifications();
  const firstName = user?.fullName?.split(' ')[0] || 'there';

  // Membership approvals happen on another device. Refresh whenever this
  // screen becomes visible so an approved member does not need to restart the
  // app or wait for an authentication state change.
  useFocusEffect(useCallback(() => {
    refreshWorkspaces();
  }, [refreshWorkspaces]));

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>AgileFlow</Text>
            <Text style={styles.kicker}>YOUR WORKSPACE</Text>
          </View>
          <TouchableOpacity style={styles.notificationBell} onPress={() => navigation.navigate('Notifications')} accessibilityLabel="Notifications">
            <Text style={styles.bellText}>●</Text>{unreadCount ? <View style={styles.badge}><Text style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text></View> : null}
          </TouchableOpacity>
          <TouchableOpacity style={styles.profileCircle} onPress={logout} accessibilityLabel="Sign out">
            <Text style={styles.profileText}>A</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.welcome}>Welcome, {firstName}!</Text>
        <Text style={styles.subtitle}>Choose a Workspace to get started.</Text>

        <View style={styles.actions}>
          <PremiumButton label="+ Create Workspace" onPress={() => navigation.navigate('CreateWorkspace')} style={styles.actionButton} />
          <PremiumButton label="Join Workspace" variant="secondary" onPress={() => navigation.navigate('JoinWorkspace')} />
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Your Workspaces</Text>
          <Text style={styles.limit}>{workspaces.length}/{maxWorkspaces}</Text>
        </View>

        {isLoading ? (
          <ActivityIndicator color="#2563EB" style={styles.state} />
        ) : error ? (
          <View style={styles.errorState}>
            <Text style={styles.error}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={refreshWorkspaces}>
              <Text style={styles.retryText}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : workspaces.length ? (
          workspaces.map((workspace) => (
            <WorkspaceCard
              key={workspace.id}
              workspace={workspace}
              onPress={() => navigation.navigate('ProjectOverview', { workspaceId: workspace.id })}
              onChat={() => navigation.navigate('ChatHome', { workspaceId: workspace.id })}
            />
          ))
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>No Workspaces yet</Text>
            <Text style={styles.emptyText}>
              Create a Workspace or request to join one with a Join Code.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, marginBottom: 32 },
  brand: { ...typography.title },
  kicker: { color: colors.indigo, fontSize: 10, fontWeight: '800', letterSpacing: 1.2, marginTop: 3 },
  profileCircle: { width: 44, height: 44, borderRadius: radii.md, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  profileText: { color: '#FFFFFF', fontSize: 20, fontWeight: 'bold' },
  notificationBell: { width: 40, height: 40, borderRadius: radii.md, backgroundColor: colors.indigoSoft, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  bellText: { color: colors.indigo, fontSize: 20 },
  badge: { position: 'absolute', right: -4, top: -4, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeText: { color: '#FFF', fontSize: 9, fontWeight: '700' },
  welcome: { ...typography.display },
  subtitle: { ...typography.muted, marginTop: 7, marginBottom: 24 },
  actions: { marginBottom: 30 },
  actionButton: { marginBottom: 10 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 13 },
  sectionTitle: { ...typography.section },
  limit: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
  state: { marginTop: 30 },
  error: { color: '#B91C1C', backgroundColor: '#FEF2F2', borderRadius: 12, padding: 15 },
  errorState: { alignItems: 'stretch' },
  retryButton: { alignSelf: 'center', marginTop: 12, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10, backgroundColor: '#2563EB' },
  retryText: { color: '#FFFFFF', fontWeight: '700' },
  emptyState: { alignItems: 'center', backgroundColor: colors.surface, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.border, padding: 28 },
  emptyTitle: { color: colors.navy, fontSize: 17, fontWeight: '800', marginBottom: 7 },
  emptyText: { ...typography.muted, textAlign: 'center' },
});
