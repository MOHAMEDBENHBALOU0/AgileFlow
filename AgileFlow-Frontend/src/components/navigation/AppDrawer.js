import React, { useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthentication } from '../../context/AuthenticationContext';
import { useDialog } from '../../context/DialogContext';
import { useNavigationDrawer } from '../../context/NavigationDrawerContext';
import { useNotifications } from '../../context/NotificationContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useProject } from '../../context/ProjectContext';
import useCurrentRoute from '../../hooks/useCurrentRoute';
import { navigationRef } from '../../navigation/navigationRef';
import AppIcon from '../common/AppIcon';
import PersonAvatar from '../common/PersonAvatar';
import IconButton from '../common/IconButton';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { motion, radii, spacing } from '../../theme';

const mainItems = [
  { label: 'Workspaces', icon: 'grid', route: 'WorkspaceDashboard', routes: ['WorkspaceDashboard', 'CreateWorkspace', 'JoinWorkspace'] },
];
const projectItems = [
  { label: 'Project', icon: 'folder', route: 'ProjectOverview', needsProject: true, routes: ['ProjectOverview', 'EditProject', 'CreateProject'] },
  { label: 'Tasks', icon: 'check-square', route: 'TaskList', needsProject: true, routes: ['TaskList', 'TaskDetails', 'CreateTask', 'EditTask'] },
  { label: 'Kanban board', icon: 'columns', route: 'KanbanBoard', needsProject: true },
  { label: 'Scrum', icon: 'activity', route: 'ProductBacklog', needsProject: true, routes: ['ProductBacklog', 'SprintPlanning', 'SprintBacklog', 'SprintBoard', 'SprintReview', 'SprintRetrospective', 'ScrumStatistics'] },
  { label: 'Chat', icon: 'message-circle', route: 'ChatHome', needsWorkspace: true, routes: ['ChatHome', 'ChatConversation'] },
  { label: 'Workspace settings', icon: 'settings', route: 'WorkspaceSettings', needsWorkspace: true, routes: ['WorkspaceSettings', 'WorkspaceMembers'] },
];
const accountItems = [
  { label: 'Notifications', icon: 'bell', route: 'Notifications' },
  { label: 'My profile', icon: 'user', route: 'Profile' },
  { label: 'Settings', icon: 'settings', route: 'AccountSettings', routes: ['AccountSettings', 'NotificationPreferences'] },
];

export default function AppDrawer() {
  const { typography } = useTheme();
  const styles = useStyles();
  const { user, logout } = useAuthentication();
  const { workspaces } = useWorkspace();
  const { projects } = useProject();
  const { unreadCount } = useNotifications();
  const { confirm } = useDialog();
  const { isOpen, closeDrawer } = useNavigationDrawer();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const drawerWidth = Math.min(320, Math.round(windowWidth * 0.86));
  const route = useCurrentRoute();
  const lastWorkspaceId = useRef(null);
  const [mounted, setMounted] = useState(false);
  const animation = useRef(new Animated.Value(0)).current;

  // Follow the workspace on screen, then the last one visited, then the first.
  const routeWorkspaceId = Number(route?.params?.workspaceId) || null;
  useEffect(() => { if (routeWorkspaceId) lastWorkspaceId.current = routeWorkspaceId; }, [routeWorkspaceId]);
  const currentId = routeWorkspaceId || lastWorkspaceId.current;
  const workspace = workspaces.find((item) => item.id === currentId) || workspaces[0];
  const project = workspace ? projects.find((item) => item.workspaceId === workspace.id) : null;
  const name = user?.fullName || user?.name || 'AgileFlow user';

  useEffect(() => {
    if (isOpen) setMounted(true);
    Animated.timing(animation, {
      toValue: isOpen ? 1 : 0,
      duration: isOpen ? motion.slow : motion.base,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => { if (finished && !isOpen) setMounted(false); });
    if (!isOpen) return undefined;
    const handler = BackHandler.addEventListener('hardwareBackPress', () => { closeDrawer(); return true; });
    return () => handler.remove();
  }, [animation, closeDrawer, isOpen]);

  const go = (item) => {
    closeDrawer();
    if (!navigationRef.isReady()) return;
    if (item.needsWorkspace && !workspace) { navigationRef.navigate('WorkspaceDashboard'); return; }
    if (item.needsProject && !project) {
      // The overview explains the missing project and offers to create it.
      if (workspace) navigationRef.navigate('ProjectOverview', { workspaceId: workspace.id });
      else navigationRef.navigate('WorkspaceDashboard');
      return;
    }
    if (item.needsProject) navigationRef.navigate(item.route, { workspaceId: workspace.id, projectId: project.id });
    else navigationRef.navigate(item.route, item.needsWorkspace ? { workspaceId: workspace.id } : undefined);
  };

  const signOut = async () => {
    closeDrawer();
    if (await confirm({ title: 'Log out?', message: 'You will need your email and password to sign back in.', confirmLabel: 'Log out', destructive: true })) await logout();
  };

  if (!mounted && !isOpen) return null;

  const renderItem = (item) => (
    <DrawerItem
      key={item.label}
      item={item}
      active={(item.routes || [item.route]).includes(route?.name)}
      count={item.route === 'Notifications' ? unreadCount : 0}
      onPress={() => go(item)}
    />
  );

  return (
    <View pointerEvents={isOpen ? 'auto' : 'none'} style={styles.layer}>
      <Animated.View style={[styles.scrim, { opacity: animation.interpolate({ inputRange: [0, 1], outputRange: [0, 0.72] }) }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close navigation menu" style={styles.fill} onPress={closeDrawer} />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        style={[styles.drawer, { width: drawerWidth, paddingTop: insets.top + spacing.md, transform: [{ translateX: animation.interpolate({ inputRange: [0, 1], outputRange: [-drawerWidth, 0] }) }] }]}
      >
        <View style={styles.profile}>
          <PersonAvatar userId={user?.id} name={name} size={44} />
          <View style={styles.fill}>
            <Text style={typography.strong} numberOfLines={1}>{name}</Text>
            <Text style={typography.caption} numberOfLines={1}>{user?.email || ''}</Text>
          </View>
          <IconButton icon="x" size={22} variant="plain" label="Close navigation menu" onPress={closeDrawer} />
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + spacing.md }}>
          <View style={styles.group}>{mainItems.map(renderItem)}</View>
          {workspace ? (
            <>
              <Text style={styles.section} numberOfLines={1}>{workspace.name}</Text>
              {projectItems.map(renderItem)}
            </>
          ) : null}
          <Text style={styles.section}>Account</Text>
          {accountItems.map(renderItem)}
          <DrawerItem item={{ label: 'Log out', icon: 'log-out' }} danger onPress={signOut} />
        </ScrollView>
      </Animated.View>
    </View>
  );
}

function DrawerItem({ item, onPress, count, danger, active }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const color = danger ? colors.danger : active ? colors.text : colors.navySoft;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count ? `${item.label}, ${count} unread` : item.label}
      accessibilityState={{ selected: Boolean(active) }}
      onPress={onPress}
      style={({ pressed }) => [styles.item, active && styles.itemActive, pressed && styles.itemPressed]}
    >
      <AppIcon name={item.icon} size={20} color={danger ? colors.danger : active ? colors.indigo : colors.textMuted} />
      <Text style={[styles.itemText, { color }, active && styles.itemTextActive]}>{item.label}</Text>
      {count ? <View style={styles.count}><Text style={styles.countText}>{count > 99 ? '99+' : count}</Text></View> : null}
    </Pressable>
  );
}

const useStyles = createStyles(({ colors, shadows, typography }) => ({
  layer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 50 },
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.scrim },
  fill: { flex: 1 },
  drawer: { position: 'absolute', top: 0, bottom: 0, left: 0, backgroundColor: colors.backgroundRaised, borderRightWidth: 1, borderRightColor: colors.border, paddingHorizontal: spacing.md, ...shadows.overlay },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  group: { marginTop: spacing.md },
  section: { ...typography.caption, fontWeight: '600', marginTop: spacing.lg, marginBottom: spacing.xs, marginLeft: 12 },
  item: { minHeight: 46, borderRadius: radii.md, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 12, marginBottom: 2 },
  itemActive: { backgroundColor: colors.indigoSoft },
  itemPressed: { backgroundColor: colors.surfaceMuted },
  itemText: { flex: 1, fontSize: 15, fontWeight: '500' },
  itemTextActive: { fontWeight: '600' },
  count: { minWidth: 22, height: 20, paddingHorizontal: 6, borderRadius: radii.pill, backgroundColor: colors.accentViolet, alignItems: 'center', justifyContent: 'center' },
  countText: { color: colors.onAccent, fontSize: 11, fontWeight: '700' },
}));
