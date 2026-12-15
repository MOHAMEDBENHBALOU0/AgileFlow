import React from 'react';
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

export default function WorkspaceDashboardScreen({ navigation, route }) {
  const { workspaces, maxWorkspaces } = useWorkspace();
  const email = route.params?.email || '';
  const firstName = email.split('@')[0] || 'there';
  const isLoading = false;
  const error = null;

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
          <View style={styles.profileCircle}>
            <Text style={styles.profileText}>A</Text>
          </View>
        </View>

        <Text style={styles.welcome}>Welcome, {firstName}!</Text>
        <Text style={styles.subtitle}>Choose a Workspace to get started.</Text>

        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => navigation.navigate('CreateWorkspace')}
          >
            <Text style={styles.primaryButtonText}>+ Create Workspace</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => navigation.navigate('JoinWorkspace')}
          >
            <Text style={styles.secondaryButtonText}>Join Workspace</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Your Workspaces</Text>
          <Text style={styles.limit}>{workspaces.length}/{maxWorkspaces}</Text>
        </View>

        {isLoading ? (
          <ActivityIndicator color="#2563EB" style={styles.state} />
        ) : error ? (
          <Text style={styles.error}>{error}</Text>
        ) : workspaces.length ? (
          workspaces.map((workspace) => (
            <WorkspaceCard
              key={workspace.id}
              workspace={workspace}
              onPress={() => navigation.navigate('ProjectOverview', { workspaceId: workspace.id })}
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
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { paddingHorizontal: 22, paddingBottom: 30 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, marginBottom: 32 },
  brand: { color: '#111827', fontSize: 25, fontWeight: 'bold' },
  kicker: { color: '#2563EB', fontSize: 10, fontWeight: '700', letterSpacing: 1.2, marginTop: 3 },
  profileCircle: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center' },
  profileText: { color: '#FFFFFF', fontSize: 20, fontWeight: 'bold' },
  welcome: { color: '#111827', fontSize: 28, fontWeight: 'bold' },
  subtitle: { color: '#6B7280', fontSize: 14, marginTop: 7, marginBottom: 24 },
  actions: { marginBottom: 30 },
  primaryButton: { height: 52, borderRadius: 12, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  secondaryButton: { height: 52, borderRadius: 12, borderWidth: 1, borderColor: '#BFDBFE', backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center' },
  secondaryButtonText: { color: '#2563EB', fontSize: 15, fontWeight: '700' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 13 },
  sectionTitle: { color: '#111827', fontSize: 19, fontWeight: '700' },
  limit: { color: '#6B7280', fontSize: 13, fontWeight: '600' },
  state: { marginTop: 30 },
  error: { color: '#B91C1C', backgroundColor: '#FEF2F2', borderRadius: 12, padding: 15 },
  emptyState: { alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 18, padding: 28 },
  emptyTitle: { color: '#111827', fontSize: 17, fontWeight: '700', marginBottom: 7 },
  emptyText: { color: '#6B7280', fontSize: 14, lineHeight: 21, textAlign: 'center' },
});
