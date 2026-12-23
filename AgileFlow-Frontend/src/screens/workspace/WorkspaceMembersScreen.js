import React, { useCallback, useEffect, useState } from 'react';
import * as Clipboard from 'expo-clipboard';
import { Text, View } from 'react-native';
import PersonAvatar from '../../components/common/PersonAvatar';
import Badge from '../../components/common/Badge';
import IconButton from '../../components/common/IconButton';
import Notice from '../../components/common/Notice';
import PremiumButton from '../../components/common/PremiumButton';
import PremiumCard from '../../components/common/PremiumCard';
import { ScreenLayout, ScreenMessage } from '../../components/common/ScreenLayout';
import SkeletonList from '../../components/common/Skeleton';
import { useAuthentication } from '../../context/AuthenticationContext';
import { useDialog } from '../../context/DialogContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import useRefresh from '../../hooks/useRefresh';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { radii, spacing } from '../../theme';

const roleTones = { Owner: 'violet', Admin: 'indigo' };
const nameOf = (person) => person.name || person.fullName || person.email || 'this member';

export default function WorkspaceMembersScreen({ navigation, route }) {
  const { typography } = useTheme();
  const styles = useStyles();
  const workspaceId = Number(route.params?.workspaceId);
  const { user } = useAuthentication();
  const { confirm, choose, toast } = useDialog();
  const {
    workspaces, listMembers, listJoinCodes, createJoinCode, listJoinRequests, decideJoinRequest,
    updateMemberRole, removeMember, isMutating, isLoading: workspacesLoading,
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

  const load = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      setMembers(await listMembers(workspaceId));
      if (canManage) {
        const [loadedCodes, loadedRequests] = await Promise.all([listJoinCodes(workspaceId), listJoinRequests(workspaceId)]);
        setCodes(loadedCodes);
        setRequests(loadedRequests);
      }
    } catch (requestError) {
      setError(requestError?.message || 'Could not load workspace members.');
    } finally {
      setIsLoading(false);
    }
  }, [canManage, listJoinCodes, listJoinRequests, listMembers, workspaceId]);
  const { refreshing, onRefresh } = useRefresh(load);

  useEffect(() => { load(); }, [load]);

  // Runs a member action, then reports the outcome and reloads the list.
  const run = async (operation, successMessage) => {
    const result = await operation();
    if (!result.success) { toast(result.error, 'danger'); return; }
    toast(successMessage);
    load();
  };

  const copyCode = async (code) => {
    await Clipboard.setStringAsync(code);
    toast('Join code copied.');
  };

  const generateCode = async () => {
    const result = await createJoinCode(workspaceId, { maxUses: 100 });
    if (!result.success) { toast(result.error, 'danger'); return; }
    setLatestJoinCode(result.joinCode);
    await Clipboard.setStringAsync(result.joinCode);
    toast('New join code created and copied.');
    load();
  };

  const decide = (request, decision) => run(
    () => decideJoinRequest(workspaceId, request.id, decision),
    decision === 'Approved' ? `${nameOf(request)} joined the workspace.` : 'Join request rejected.',
  );

  const manageMember = async (member) => {
    const nextRole = member.role === 'Admin' ? 'Member' : 'Admin';
    const action = await choose({
      title: nameOf(member),
      message: member.email,
      options: [
        ...(isOwner ? [{ value: 'role', label: nextRole === 'Admin' ? 'Make admin' : 'Change to member', icon: 'shield' }] : []),
        { value: 'remove', label: 'Remove from workspace', icon: 'user-minus', tone: 'danger' },
      ],
    });
    if (action === 'role') await run(() => updateMemberRole(workspaceId, member.id, nextRole), `${nameOf(member)} is now ${nextRole === 'Admin' ? 'an admin' : 'a member'}.`);
    if (action === 'remove' && await confirm({ title: 'Remove member?', message: `${nameOf(member)} will lose access to this workspace.`, confirmLabel: 'Remove', destructive: true })) {
      await run(() => removeMember(workspaceId, member.id), `${nameOf(member)} was removed.`);
    }
  };

  if (!workspace) {
    return workspacesLoading
      ? <ScreenMessage navigation={navigation} type="loading" title="Loading workspace" />
      : <ScreenMessage navigation={navigation} title="Workspace not found" message="You may no longer have access to it." />;
  }

  return (
    <ScreenLayout navigation={navigation} title="Members" subtitle={workspace.name} refreshing={refreshing} onRefresh={onRefresh}>
      <Notice message={error} actionLabel="Reload" onAction={load} />

      {canManage && requests.length ? (
        <PremiumCard style={styles.section}>
          <Text style={typography.section}>Join requests ({requests.length})</Text>
          {requests.map((request, index) => (
            <View key={request.id} style={[styles.request, index > 0 && styles.divider]}>
              <Person person={request} name={request.fullName || request.email} />
              <View style={styles.decisions}>
                <PremiumButton size="sm" label="Reject" variant="outline" disabled={isMutating} style={styles.decision} onPress={() => decide(request, 'Rejected')} />
                <PremiumButton size="sm" label="Accept" icon="check" disabled={isMutating} style={styles.decision} onPress={() => decide(request, 'Approved')} />
              </View>
            </View>
          ))}
        </PremiumCard>
      ) : null}

      {isLoading && !members.length ? <SkeletonList count={3} height={72} /> : error && !members.length ? null : (
        <PremiumCard style={styles.section}>
          <Text style={typography.section}>Team ({members.length})</Text>
          {members.map((member, index) => {
            const manageable = canManage && member.role !== 'Owner' && (isOwner || member.role === 'Member');
            return (
              <View key={member.id} style={[styles.member, index > 0 && styles.divider]}>
                <Person person={member} name={nameOf(member)} isYou={Number(member.id) === Number(user?.id)} />
                <Badge label={member.role} tone={roleTones[member.role] || 'neutral'} style={styles.role} />
                {manageable ? <IconButton icon="more" variant="plain" label={`Manage ${nameOf(member)}`} disabled={isMutating} onPress={() => manageMember(member)} /> : null}
              </View>
            );
          })}
          {!members.length ? <Text style={styles.note}>No members found.</Text> : null}
        </PremiumCard>
      )}

      {canManage ? (
        <PremiumCard style={styles.section}>
          <Text style={typography.section}>Invite with a join code</Text>
          {latestJoinCode ? (
            <View style={styles.codeRow}>
              <Text selectable style={styles.code}>{latestJoinCode}</Text>
              <IconButton icon="copy" variant="plain" label="Copy join code" onPress={() => copyCode(latestJoinCode)} />
            </View>
          ) : (
            <Text style={styles.note}>{hasActiveCode ? 'A code is active, but it is only shown once. Generate a new one to share it.' : 'Generate a code and share it with your team.'}</Text>
          )}
          <PremiumButton label="Generate and copy code" loadingLabel="Working…" icon="key" variant="secondary" loading={isMutating} onPress={generateCode} />
          {!requests.length && !error ? <Text style={styles.footnote}>No pending join requests.</Text> : null}
        </PremiumCard>
      ) : null}
    </ScreenLayout>
  );
}

function Person({ person, name, isYou }) {
  const { typography } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.person}>
      <PersonAvatar userId={person.userId ?? person.id} avatarUrl={person.avatarUrl} name={name} size={40} />
      <View style={styles.personCopy}>
        <Text style={typography.strong} numberOfLines={1}>{name}{isYou ? ' (you)' : ''}</Text>
        <Text style={typography.caption} numberOfLines={1}>{person.email}</Text>
      </View>
    </View>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  role: { alignSelf: 'center' },
  section: { marginBottom: 14 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  member: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 6 },
  request: { paddingVertical: 12, gap: 12 },
  person: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  personCopy: { flex: 1 },
  decisions: { flexDirection: 'row', gap: 10 },
  decision: { flex: 1 },
  note: { ...typography.muted, marginTop: spacing.xs, marginBottom: spacing.md },
  footnote: { ...typography.caption, textAlign: 'center', marginTop: 12 },
  codeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surfaceMuted, borderRadius: radii.md, borderWidth: 1, borderColor: colors.border, paddingLeft: spacing.md, paddingRight: 6, paddingVertical: 6, marginVertical: spacing.md },
  code: { color: colors.text, fontSize: 18, fontWeight: '700', letterSpacing: 1.5 },
}));
