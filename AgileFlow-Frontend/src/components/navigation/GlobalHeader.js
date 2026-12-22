import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigationDrawer } from '../../context/NavigationDrawerContext';
import { useNotifications } from '../../context/NotificationContext';
import { navigationRef } from '../../navigation/navigationRef';
import AppIcon from '../common/AppIcon';
import { colors, radii, shadows } from '../../theme';

export default function GlobalHeader() {
  const { openDrawer } = useNavigationDrawer();
  const { unreadCount } = useNotifications();
  return (
    <View pointerEvents="box-none" style={styles.layer}>
      <View style={styles.context}><Text style={styles.contextText}>AgileFlow</Text></View>
      <Pressable accessibilityRole="button" accessibilityLabel="Open navigation menu" onPress={openDrawer} style={styles.menu}>
        <AppIcon name="menu" size={19} color={colors.navy} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Open notifications" onPress={() => navigationRef.isReady() && navigationRef.navigate('Notifications')} style={styles.notifications}>
        <AppIcon name="bell" size={19} color={colors.navy} />
        {unreadCount > 0 ? <View style={styles.badge}><Text style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text></View> : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFillObject, zIndex: 20 },
  menu: { position: 'absolute', top: 10, left: 14, width: 42, height: 42, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', ...shadows.card },
  notifications: { position: 'absolute', top: 10, right: 14, width: 42, height: 42, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', ...shadows.card },
  context: { position: 'absolute', top: 10, left: 70, right: 70, height: 42, alignItems: 'center', justifyContent: 'center' },
  contextText: { color: colors.navy, fontSize: 13, fontWeight: '800' },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 10, backgroundColor: colors.violet, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.surface },
  badgeText: { color: colors.surface, fontSize: 9, fontWeight: '800' },
});
