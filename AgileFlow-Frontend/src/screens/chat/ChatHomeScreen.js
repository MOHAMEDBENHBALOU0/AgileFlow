import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useChat } from '../../context/ChatContext';
import AppIcon from '../../components/common/AppIcon';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAuthentication } from '../../context/AuthenticationContext';
import { colors, radii, spacing, typography } from '../../theme';

export default function ChatHomeScreen({ navigation, route }) {
  const workspaceId = Number(route.params?.workspaceId);
  const { workspaces } = useWorkspace();
  const { user } = useAuthentication();
  const { conversations, refreshConversations, openGroup, openPrivate, isLoading, error } = useChat();
  const workspace = workspaces.find((item) => item.id === workspaceId);
  const { listMembers } = useWorkspace();
  const [members, setMembers] = useState([]);
  const [membersError, setMembersError] = useState('');
  useEffect(() => {
    let active = true;
    setMembersError('');
    Promise.all([refreshConversations(workspaceId), listMembers(workspaceId)])
      .then(([, loadedMembers]) => { if (active) setMembers(loadedMembers || []); })
      .catch((requestError) => { if (active) setMembersError(requestError?.message || 'Workspace members could not be loaded.'); });
    return () => { active = false; };
  }, [workspaceId, refreshConversations, listMembers]);
  const otherMembers = members.filter((member) => member.id !== Number(user?.id));
  const go = async (conversationPromise) => { const conversation = await conversationPromise; if (conversation) navigation.navigate('ChatConversation', { workspaceId, conversationId: conversation.id }); };
  return <SafeAreaView style={styles.container}><ScrollView contentContainerStyle={styles.content}>
    <TouchableOpacity style={styles.backRow} onPress={() => navigation.goBack()}><AppIcon name="arrow-left" size={17} color={colors.indigo} /><Text style={styles.back}>Workspace</Text></TouchableOpacity>
    <Text style={styles.title}>{workspace?.name || 'Workspace'} chat</Text>
    <TouchableOpacity style={styles.group} onPress={() => go(openGroup(workspaceId))}><Text style={styles.groupTitle}>Workspace group chat</Text><Text style={styles.groupText}>Talk with everyone in this Workspace</Text></TouchableOpacity>
    <Text style={styles.section}>Private conversations</Text>
    {isLoading ? <ActivityIndicator color="#2563EB" /> : error ? <View><Text style={styles.error}>{error}</Text><TouchableOpacity onPress={() => refreshConversations(workspaceId)}><Text style={styles.retry}>Try again</Text></TouchableOpacity></View> : conversations.filter((item) => item.type === 'private').map((conversation) => <TouchableOpacity key={conversation.id} style={styles.item} onPress={() => navigation.navigate('ChatConversation', { workspaceId, conversationId: conversation.id })}><Text style={styles.itemTitle}>{conversation.participants.map((item) => item.name).join(', ') || 'Private conversation'}</Text><Text style={styles.itemText}>{conversation.lastMessage || 'No messages yet.'}</Text></TouchableOpacity>)}
    {membersError ? <Text style={styles.error}>{membersError}</Text> : null}
    {otherMembers.map((member) => <TouchableOpacity key={`new-${member.id}`} style={styles.member} onPress={() => go(openPrivate(workspaceId, member.id))}><Text style={styles.memberText}>Message {member.name}</Text><Text style={styles.role}>{member.role}</Text></TouchableOpacity>)}
    {!conversations.some((item) => item.type === 'private') && !otherMembers.length ? <Text style={styles.empty}>No private conversations yet.</Text> : null}
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: colors.background }, content: { padding: spacing.lg }, backRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 25 }, back: { color: colors.indigo, fontWeight: '800' }, title: { ...typography.display, marginBottom: 18 }, group: { backgroundColor: colors.navy, borderRadius: radii.lg, padding: 18 }, groupTitle: { color: '#FFF', fontSize: 16, fontWeight: '800' }, groupText: { color: '#C9D2F6', marginTop: 5 }, section: { ...typography.section, marginTop: 26, marginBottom: 10 }, item: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: 15, marginBottom: 9 }, itemTitle: { color: colors.navy, fontWeight: '800' }, itemText: { color: colors.textMuted, marginTop: 4 }, member: { backgroundColor: colors.indigoSoft, borderRadius: radii.sm, padding: 13, marginTop: 7, flexDirection: 'row', justifyContent: 'space-between' }, memberText: { color: colors.indigo, fontWeight: '800' }, role: { color: colors.textMuted }, empty: { color: colors.textMuted }, error: { color: colors.danger, marginBottom: 10 }, retry: { color: colors.indigo, fontWeight: '800' },
});
