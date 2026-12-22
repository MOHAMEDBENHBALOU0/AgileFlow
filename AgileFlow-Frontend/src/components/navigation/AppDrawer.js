import React, { useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuthentication } from '../../context/AuthenticationContext';
import { useNavigationDrawer } from '../../context/NavigationDrawerContext';
import { useNotifications } from '../../context/NotificationContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useProject } from '../../context/ProjectContext';
import { navigationRef } from '../../navigation/navigationRef';
import AppIcon from '../common/AppIcon';
import { colors, radii, spacing, typography } from '../../theme';

const primaryItems = [
  { label: 'Dashboard', icon: 'grid', route: 'WorkspaceDashboard' },
  { label: 'Workspaces', icon: 'briefcase', route: 'WorkspaceDashboard' },
  { label: 'Projects', icon: 'folder', route: 'ProjectOverview', needsProject: true },
  { label: 'My Tasks', icon: 'check-square', route: 'TaskList', needsProject: true },
  { label: 'Kanban Board', icon: 'columns', route: 'KanbanBoard', needsProject: true },
  { label: 'Scrum Workspace', icon: 'activity', route: 'ProductBacklog', needsProject: true },
];
const communicationItems = [
  { label: 'Chat', icon: 'message-circle', route: 'ChatHome', needsWorkspace: true },
  { label: 'Notifications', icon: 'bell', route: 'Notifications' },
];

export default function AppDrawer() {
  const { user, logout } = useAuthentication();
  const { workspaces } = useWorkspace();
  const { projects } = useProject();
  const { unreadCount } = useNotifications();
  const { isOpen, closeDrawer } = useNavigationDrawer();
  const [routeName, setRouteName] = useState(() => navigationRef.getCurrentRoute()?.name);
  const animation = useRef(new Animated.Value(0)).current;
  const workspace = workspaces[0];
  const project = workspace ? projects.find((item) => item.workspaceId === workspace.id) : null;

  useEffect(() => {
    Animated.timing(animation, { toValue: isOpen ? 1 : 0, duration: 240, useNativeDriver: true }).start();
    if (!isOpen) return undefined;
    const handler = BackHandler.addEventListener('hardwareBackPress', () => { closeDrawer(); return true; });
    return () => handler.remove();
  }, [animation, closeDrawer, isOpen]);
  useEffect(() => {
    const unsubscribe = navigationRef.addListener('state', () => setRouteName(navigationRef.getCurrentRoute()?.name));
    return unsubscribe;
  }, []);

  const go = (item) => {
    closeDrawer();
    const params = workspace ? { workspaceId: workspace.id } : undefined;
    if (!navigationRef.isReady()) return;
    if (item.needsWorkspace && !workspace) { navigationRef.navigate('WorkspaceDashboard'); return; }
    if (item.needsProject && !project) { navigationRef.navigate('WorkspaceDashboard'); return; }
    const projectParams = project ? { workspaceId: workspace.id, projectId: project.id } : {};
    navigationRef.navigate(item.route, item.needsProject ? projectParams : params);
  };
  const doLogout = async () => { closeDrawer(); await logout(); };

  return <View pointerEvents={isOpen ? 'auto' : 'none'} style={styles.layer}>
    <Animated.View style={[styles.scrim, { opacity: animation }]}><Pressable style={StyleSheet.absoluteFill} onPress={closeDrawer} /></Animated.View>
    <Animated.View style={[styles.drawer, { transform: [{ translateX: animation.interpolate({ inputRange: [0, 1], outputRange: [-340, 0] }) }] }]}>
      <View style={styles.profile}><View style={styles.avatar}><Text style={styles.avatarText}>{(user?.fullName || user?.name || 'A').slice(0, 1).toUpperCase()}</Text></View><View style={styles.profileCopy}><Text style={styles.brand}>AgileFlow</Text><Text style={styles.userName} numberOfLines={1}>{user?.fullName || user?.name || 'AgileFlow user'}</Text><Text style={styles.email} numberOfLines={1}>{user?.email || ''}</Text></View><Pressable onPress={closeDrawer}><AppIcon name="x" size={20} color={colors.textMuted} /></Pressable></View>
      {workspace ? <View style={styles.context}><AppIcon name="briefcase" size={14} color={colors.indigo} /><Text style={styles.contextText} numberOfLines={1}>{workspace.name}</Text></View> : null}
      <Text style={styles.section}>MAIN</Text>{primaryItems.map((item) => <DrawerItem key={item.label} item={item} active={routeName === item.route} onPress={() => go(item)} />)}
      <Text style={styles.section}>COMMUNICATION</Text>{communicationItems.map((item) => <DrawerItem key={item.label} item={item} active={routeName === item.route} count={item.route === 'Notifications' ? unreadCount : 0} onPress={() => go(item)} />)}
      <View style={styles.account}><Text style={styles.section}>ACCOUNT</Text><DrawerItem item={{ label: 'My Profile', icon: 'user', route: 'Profile' }} active={routeName === 'Profile'} onPress={() => go({ route: 'Profile' })} /><DrawerItem item={{ label: 'Settings', icon: 'sliders', route: 'NotificationPreferences' }} active={routeName === 'NotificationPreferences'} onPress={() => go({ route: 'NotificationPreferences' })} /><DrawerItem item={{ label: 'Language · English', icon: 'globe', route: 'Profile' }} onPress={() => go({ route: 'Profile' })} /><DrawerItem item={{ label: 'Logout', icon: 'log-out', route: null }} danger onPress={doLogout} /></View>
    </Animated.View>
  </View>;
}

function DrawerItem({ item, onPress, count, danger, active }) { return <Pressable accessibilityRole="button" accessibilityLabel={item.label} onPress={onPress} style={({ pressed }) => [styles.item, active && styles.itemActive, pressed && styles.itemPressed]}><View style={[styles.itemIcon, active && styles.itemIconActive, danger && styles.dangerIcon]}><AppIcon name={item.icon} size={17} color={danger ? colors.danger : active ? colors.indigo : colors.navySoft} /></View><Text style={[styles.itemText, active && styles.itemTextActive, danger && styles.dangerText]}>{item.label}</Text>{count ? <View style={styles.count}><Text style={styles.countText}>{count}</Text></View> : null}</Pressable>; }

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFillObject, zIndex: 50 }, scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: '#09112B' }, drawer: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 326, backgroundColor: colors.surface, paddingTop: 48, paddingHorizontal: 18, elevation: 12, shadowColor: '#09112B', shadowOpacity: 0.2, shadowRadius: 22, shadowOffset: { width: 6, height: 0 } }, profile: { flexDirection: 'row', alignItems: 'center', paddingBottom: 18, borderBottomWidth: 1, borderBottomColor: colors.border }, avatar: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center', marginRight: 12 }, avatarText: { color: colors.surface, fontSize: 20, fontWeight: '800' }, profileCopy: { flex: 1 }, brand: { ...typography.section, fontSize: 16, color: colors.indigo, marginBottom: 5 }, userName: { ...typography.body, fontWeight: '800' }, email: { ...typography.muted, fontSize: 11 }, context: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.indigoSoft, padding: 11, borderRadius: radii.sm, marginTop: 14 }, contextText: { color: colors.indigo, fontSize: 12, fontWeight: '800', flex: 1 }, section: { color: colors.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: 1.3, marginTop: 19, marginBottom: 7 }, item: { minHeight: 45, borderRadius: radii.sm, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, marginBottom: 3 }, itemActive: { backgroundColor: colors.indigoSoft }, itemPressed: { opacity: 0.75 }, itemIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center', marginRight: 10 }, itemIconActive: { backgroundColor: colors.surface }, itemText: { color: colors.navySoft, fontSize: 14, fontWeight: '700', flex: 1 }, itemTextActive: { color: colors.indigo }, count: { minWidth: 21, height: 21, paddingHorizontal: 5, borderRadius: 11, backgroundColor: colors.violet, alignItems: 'center', justifyContent: 'center' }, countText: { color: colors.surface, fontSize: 10, fontWeight: '800' }, account: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 12 }, dangerIcon: { backgroundColor: colors.dangerSoft }, dangerText: { color: colors.danger },
});
