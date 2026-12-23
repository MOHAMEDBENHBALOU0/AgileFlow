import React from 'react';
import { Text, View } from 'react-native';
import Avatar from '../../components/common/Avatar';
import Badge from '../../components/common/Badge';
import ListRow from '../../components/common/ListRow';
import PremiumButton from '../../components/common/PremiumButton';
import PremiumCard from '../../components/common/PremiumCard';
import { ScreenLayout, ScreenMessage } from '../../components/common/ScreenLayout';
import { useAuthentication } from '../../context/AuthenticationContext';
import { useDialog } from '../../context/DialogContext';
import { useNotifications } from '../../context/NotificationContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { leaveWorkspaceScreens } from '../../navigation/navigationRef';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { spacing } from '../../theme';

export default function WorkspaceSettingsScreen({ navigation, route }) {
  const { typography } = useTheme();
  const styles = useStyles();
  const workspaceId = Number(route.params?.workspaceId);
  const { user } = useAuthentication();
  const { workspaces, deleteWorkspace, isMutating, isLoading } = useWorkspace();
  const { refresh: refreshNotifications } = useNotifications();
  const { confirm, toast } = useDialog();
  const workspace = workspaces.find((item) => item.id === workspaceId);

  if (!workspace) {
    return isLoading
      ? <ScreenMessage navigation={navigation} type="loading" title="Loading workspace" />
      : <ScreenMessage navigation={navigation} title="Workspace not found" message="You may no longer have access to it." />;
  }

  const role = workspace.role || workspace.members?.find((member) => Number(member.id) === Number(user?.id))?.role;
  const canDelete = role === 'Owner' || role === 'Admin';

  const removeWorkspace = async () => {
    const accepted = await confirm({
      title: 'Delete this workspace?',
      message: `Everything in ${workspace.name} will be permanently deleted for all ${workspace.memberCount} ${workspace.memberCount === 1 ? 'member' : 'members'}: projects, tasks, sprints, comments, files, chats and notifications. This cannot be undone.`,
      requiredText: workspace.name,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!accepted) return;
    const result = await deleteWorkspace(workspaceId);
    if (!result.success) { toast(`${workspace.name} was not deleted. ${result.error}`, 'danger'); return; }
    leaveWorkspaceScreens(workspaceId);
    toast(`${workspace.name} was deleted.`);
    refreshNotifications();
  };

  return (
    <ScreenLayout navigation={navigation} title="Workspace settings" subtitle={workspace.name}>
      <PremiumCard style={styles.identity}>
        <Avatar name={workspace.name} uri={workspace.imageUri} size={60} />
        <View style={styles.copy}>
          <Text style={typography.section} numberOfLines={2}>{workspace.name}</Text>
          {workspace.description ? <Text style={styles.description}>{workspace.description}</Text> : null}
          {role ? <Badge label={role} tone={role === 'Owner' ? 'violet' : role === 'Admin' ? 'indigo' : 'neutral'} style={styles.role} /> : null}
        </View>
      </PremiumCard>

      <PremiumCard style={styles.list}>
        <ListRow icon="users" title="Members and invitations" caption="Roles, join codes and join requests" last onPress={() => navigation.navigate('WorkspaceMembers', { workspaceId })} />
      </PremiumCard>

      {canDelete ? (
        <PremiumCard style={styles.danger}>
          <Text style={styles.dangerTitle}>Delete workspace</Text>
          <Text style={styles.dangerText}>Permanently removes the workspace with its projects, tasks, sprints, files and chats, for every member.</Text>
          <PremiumButton label="Delete workspace" loadingLabel="Deleting…" icon="trash-2" variant="destructive" loading={isMutating} onPress={removeWorkspace} />
        </PremiumCard>
      ) : <Text style={styles.note}>Only an owner or admin can delete this workspace.</Text>}
    </ScreenLayout>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: 14 },
  copy: { flex: 1, alignItems: 'flex-start' },
  description: { ...typography.muted, marginTop: 2 },
  role: { marginTop: spacing.xs },
  list: { paddingVertical: 4, marginBottom: 14 },
  danger: { borderColor: colors.danger, marginTop: spacing.md },
  dangerTitle: { ...typography.section, color: colors.danger },
  dangerText: { ...typography.muted, marginTop: spacing.xxs, marginBottom: spacing.md },
  note: { ...typography.muted, textAlign: 'center', marginTop: spacing.md },
}));
