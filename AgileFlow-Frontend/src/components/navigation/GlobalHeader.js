import React from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigationDrawer } from '../../context/NavigationDrawerContext';
import { useNotifications } from '../../context/NotificationContext';
import useCurrentRoute from '../../hooks/useCurrentRoute';
import { navigationRef } from '../../navigation/navigationRef';
import BrandMark from '../common/BrandMark';
import IconButton from '../common/IconButton';
import { createStyles } from '../../context/ThemeContext';
import { layout, radii } from '../../theme';

// These screens bring their own full-height header.
const immersiveRoutes = new Set(['ChatConversation']);

export default function GlobalHeader() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { openDrawer } = useNavigationDrawer();
  const { unreadCount } = useNotifications();
  const route = useCurrentRoute();
  if (immersiveRoutes.has(route?.name)) return null;

  return (
    <View style={[styles.bar, { height: insets.top + layout.headerClearance, paddingTop: insets.top }]}>
      <IconButton icon="menu" size={24} variant="plain" label="Open navigation menu" onPress={openDrawer} />
      <View style={styles.brand}><BrandMark size={28} /><Text style={styles.brandText}>Agile<Text style={styles.brandAccent}>Flow</Text></Text></View>
      <IconButton
        icon="bell"
        size={22}
        variant="plain"
        label={unreadCount ? `Open notifications, ${unreadCount} unread` : 'Open notifications'}
        onPress={() => navigationRef.isReady() && navigationRef.navigate('Notifications')}
      >
        {unreadCount > 0 ? <View style={styles.badge}><Text allowFontScaling={false} style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text></View> : null}
      </IconButton>
    </View>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  bar: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, backgroundColor: colors.background, borderBottomWidth: 1, borderBottomColor: colors.border },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandText: { ...typography.strong, letterSpacing: -0.2 },
  brandAccent: { color: colors.indigo },
  badge: { position: 'absolute', top: 3, right: 2, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: radii.pill, backgroundColor: colors.accentViolet, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.background },
  badgeText: { color: colors.onAccent, fontSize: 9, fontWeight: '700' },
}));
