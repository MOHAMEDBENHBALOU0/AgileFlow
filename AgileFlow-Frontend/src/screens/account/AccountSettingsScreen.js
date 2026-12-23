import React from 'react';
import { Text } from 'react-native';
import ListRow from '../../components/common/ListRow';
import PremiumButton from '../../components/common/PremiumButton';
import PremiumCard from '../../components/common/PremiumCard';
import ThemeSelector from '../../components/common/ThemeSelector';
import { ScreenLayout } from '../../components/common/ScreenLayout';
import { useAuthentication } from '../../context/AuthenticationContext';
import { useDialog } from '../../context/DialogContext';
import { useNotifications } from '../../context/NotificationContext';
import appConfig from '../../../app.json';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { spacing } from '../../theme';

const preferenceKeys = ['taskAssignments', 'comments', 'joinRequests', 'taskStatusChanges', 'chatMessages'];

export default function AccountSettingsScreen({ navigation }) {
  const { typography } = useTheme();
  const styles = useStyles();
  const { user, logout } = useAuthentication();
  const { preferences } = useNotifications();
  const { confirm } = useDialog();
  const enabled = preferences ? preferenceKeys.filter((key) => preferences[key]).length : null;

  const signOut = async () => {
    if (await confirm({ title: 'Log out?', message: 'You will need your email and password to sign back in.', confirmLabel: 'Log out', destructive: true })) await logout();
  };

  return (
    <ScreenLayout navigation={navigation} title="Settings" subtitle={user?.email}>
      <Text style={styles.heading}>Account</Text>
      <PremiumCard style={styles.list}>
        <ListRow icon="user" title="My profile" caption="Name, email and workspaces" onPress={() => navigation.navigate('Profile')} />
        <ListRow icon="bell" title="Notifications" caption={enabled == null ? 'Choose what reaches you' : `${enabled} of ${preferenceKeys.length} types enabled`} last onPress={() => navigation.navigate('NotificationPreferences')} />
      </PremiumCard>
      <Text style={styles.heading}>Appearance</Text>
      <PremiumCard style={styles.appearance}>
        <ThemeSelector />
        <Text style={styles.note}>System follows the light or dark setting of your phone.</Text>
      </PremiumCard>
      <Text style={styles.heading}>About</Text>
      <PremiumCard style={styles.list}>
        <ListRow icon="globe" title="Language" right={<Text style={typography.muted}>English</Text>} />
        <ListRow icon="info" title="Version" right={<Text style={typography.muted}>{appConfig.expo.version}</Text>} last />
      </PremiumCard>
      <PremiumButton label="Log out" icon="log-out" variant="destructive" style={styles.logout} onPress={signOut} />
    </ScreenLayout>
  );
}

const useStyles = createStyles(({ typography }) => ({
  heading: { ...typography.section, marginBottom: spacing.sm },
  list: { paddingVertical: 4, marginBottom: spacing.lg },
  appearance: { marginBottom: spacing.lg },
  note: { ...typography.caption, marginTop: 12 },
  logout: { marginTop: spacing.xs },
}));
