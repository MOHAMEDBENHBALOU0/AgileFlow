import React, { useEffect, useState } from 'react';
import * as Clipboard from 'expo-clipboard';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthentication } from '../../context/AuthenticationContext';
import { useWorkspace } from '../../context/WorkspaceContext';

export default function WorkspaceMembersScreen({ navigation, route }) {
  const workspaceId = Number(route.params?.workspaceId);
  const { user } = useAuthentication();
  const {
    workspaces, listMembers, listJoinCodes, createJoinCode, listJoinRequests, decideJoinRequest,
    updateMemberRole, removeMember, isMutating,
  } = useWorkspace();
  const workspace = workspaces.find((item) => item.id === workspaceId);
  const [members, setMembers] = useState([]);
  const [codes, setCodes] = useState([]);
  const [latestJoinCode, setLatestJoinCode] = useState('');
  const [requests, setRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const membership = workspace?.members?.find((item) => Number(item.id) === Number(user?.id));
  const canManage = membership?.role === 'Owner' || membership?.role === 'Admin';
  const isOwner = membership?.role === 'Owner';
  const hasActiveCode = codes.some((code) => code.isActive);

  const load = async () => {
    setIsLoading(true); setError('');
    try {
      const loadedMembers = await listMembers(workspaceId);
      setMembers(loadedMembers);
      if (canManage) {
        const [loadedCodes, loadedRequests] = await Promise.all([listJoinCodes(workspaceId), listJoinRequests(workspaceId)]);
        setCodes(loadedCodes); setRequests(loadedRequests);
      }
    } catch (requestError) { setError(requestError?.message || 'Could not load workspace members.'); }
    finally { setIsLoading(false); }
  };

  useEffect(() => { load(); }, [workspaceId, canManage]);

  const generateCode = async () => {
    const result = await createJoinCode(workspaceId, { maxUses: 100 });
    if (!result.success) { setError(result.error); return; }
    setLatestJoinCode(result.joinCode);
    await Clipboard.setStringAsync(result.joinCode);
    Alert.alert('Join Code created', 'The new Join Code was copied to the clipboard.');
    load();
  };

  const copyCode = async (code) => {
    await Clipboard.setStringAsync(code);
    Alert.alert('Copied', 'Join Code copied to the clipboard.');
  };

  const decide = async (requestId, decision) => {
    const result = await decideJoinRequest(workspaceId, requestId, decision);
    if (!result.success) { setError(result.error); return; }
    load();
  };

  const changeRole = async (member) => {
    const nextRole = member.role === 'Admin' ? 'Member' : 'Admin';
    const result = await updateMemberRole(workspaceId, member.id, nextRole);
    if (!result.success) setError(result.error); else load();
  };

  const confirmRemove = (member) => Alert.alert('Remove member', `Remove ${member.name || member.fullName || 'this member'} from the workspace?`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: async () => { const result = await removeMember(workspaceId, member.id); if (!result.success) setError(result.error); else load(); } },
  ]);

  if (!workspace) return <SafeAreaView style={styles.container}><Text style={styles.error}>Workspace not found.</Text></SafeAreaView>;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={isLoading} onRefresh={load} />}>
        <TouchableOpacity onPress={() => navigation.goBack()}><Text style={styles.back}>‹ Workspace</Text></TouchableOpacity>
        <Text style={styles.title}>Members</Text>
        <Text style={styles.subtitle}>{workspace.name}</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {isLoading && !members.length ? <ActivityIndicator color="#2563EB" style={styles.loading} /> : members.map((member) => (
          <View key={member.id} style={styles.member}>
            <View style={styles.memberBody}><Text style={styles.memberName}>{member.name || member.fullName}</Text><Text style={styles.memberEmail}>{member.email}</Text></View>
            <Text style={styles.role}>{member.role}</Text>
            {isOwner && member.role !== 'Owner' ? <TouchableOpacity onPress={() => changeRole(member)} disabled={isMutating}><Text style={styles.action}>{member.role === 'Admin' ? 'Make Member' : 'Make Admin'}</Text></TouchableOpacity> : null}
            {canManage && member.role !== 'Owner' && (isOwner || member.role === 'Member') ? <TouchableOpacity onPress={() => confirmRemove(member)} disabled={isMutating}><Text style={styles.remove}>Remove</Text></TouchableOpacity> : null}
          </View>
        ))}
        {!isLoading && !members.length ? <Text style={styles.empty}>No members found.</Text> : null}
        {canManage ? <View style={styles.section}>
          <Text style={styles.sectionTitle}>Join Code</Text>
          {latestJoinCode ? <View style={styles.codeRow}><Text style={styles.code}>{latestJoinCode}</Text><TouchableOpacity onPress={() => copyCode(latestJoinCode)}><Text style={styles.action}>Copy</Text></TouchableOpacity></View> : <Text style={styles.empty}>{hasActiveCode ? 'An active code exists. Generate a new code to display and copy it.' : 'No active code loaded. Generate one below.'}</Text>}
          <TouchableOpacity style={styles.button} onPress={generateCode} disabled={isMutating}><Text style={styles.buttonText}>{isMutating ? 'Working…' : 'Generate and copy Join Code'}</Text></TouchableOpacity>
          <Text style={styles.sectionTitle}>Pending Join Requests</Text>
          {requests.length ? requests.map((request) => <View key={request.id} style={styles.request}><View style={styles.memberBody}><Text style={styles.memberName}>{request.fullName || request.email}</Text><Text style={styles.memberEmail}>{request.email}</Text></View><TouchableOpacity onPress={() => decide(request.id, 'Approved')}><Text style={styles.action}>Accept</Text></TouchableOpacity><TouchableOpacity onPress={() => decide(request.id, 'Rejected')}><Text style={styles.remove}>Reject</Text></TouchableOpacity></View>) : <Text style={styles.empty}>No pending join requests.</Text>}
        </View> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' }, content: { padding: 22, paddingBottom: 35 }, back: { color: '#2563EB', fontWeight: '600', marginBottom: 24 }, title: { color: '#111827', fontSize: 28, fontWeight: 'bold' }, subtitle: { color: '#6B7280', marginTop: 5, marginBottom: 18 }, member: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: 14, padding: 14, marginBottom: 8 }, memberBody: { flex: 1 }, memberName: { color: '#111827', fontWeight: '700' }, memberEmail: { color: '#9CA3AF', fontSize: 12, marginTop: 3 }, role: { color: '#2563EB', fontSize: 12, fontWeight: '700', marginHorizontal: 8 }, action: { color: '#2563EB', fontSize: 11, fontWeight: '700', marginHorizontal: 5 }, remove: { color: '#B91C1C', fontSize: 11, fontWeight: '700', marginLeft: 5 }, section: { backgroundColor: '#FFF', borderRadius: 16, padding: 16, marginTop: 18 }, sectionTitle: { color: '#111827', fontSize: 16, fontWeight: '700', marginBottom: 12, marginTop: 5 }, codeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#EFF6FF', borderRadius: 10, padding: 13, marginBottom: 12 }, code: { color: '#1D4ED8', fontSize: 18, fontWeight: '800', letterSpacing: 1 }, button: { height: 48, borderRadius: 11, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center', marginBottom: 18 }, buttonText: { color: '#FFF', fontWeight: '700' }, request: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#F3F4F6', paddingVertical: 12 }, empty: { color: '#9CA3AF', fontSize: 13, marginVertical: 10 }, loading: { marginTop: 30 }, error: { color: '#B91C1C', backgroundColor: '#FEF2F2', padding: 12, borderRadius: 10, marginBottom: 12 },
});
