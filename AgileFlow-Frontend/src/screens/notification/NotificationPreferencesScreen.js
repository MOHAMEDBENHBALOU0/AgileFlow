import React, { useEffect, useState } from 'react';
import { Linking, Switch, Text } from 'react-native';
import ListRow from '../../components/common/ListRow';
import Notice from '../../components/common/Notice';
import PremiumCard from '../../components/common/PremiumCard';
import { ScreenLayout } from '../../components/common/ScreenLayout';
import ScreenState from '../../components/common/ScreenState';
import SkeletonList from '../../components/common/Skeleton';
import { useNotifications } from '../../context/NotificationContext';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { spacing } from '../../theme';

const options = [
  { key: 'taskAssignments', label: 'Task assignments', caption: 'When a task is assigned to you', icon: 'user-plus' },
  { key: 'comments', label: 'Task comments', caption: 'New comments on your tasks', icon: 'message-square' },
  { key: 'taskStatusChanges', label: 'Task status changes', caption: 'When a task moves forward or back', icon: 'activity' },
  { key: 'joinRequests', label: 'Join request results', caption: 'When a workspace accepts or rejects you', icon: 'briefcase' },
  { key: 'chatMessages', label: 'Chat messages', caption: 'Group and direct messages', icon: 'message-circle' },
];

const pushNotices = {
  denied: { tone: 'warning', message: 'Notifications are turned off for AgileFlow on this phone.', actionLabel: 'Open settings' },
  failed: { tone: 'warning', message: 'This phone could not be registered for push notifications. Check your connection.', actionLabel: 'Try again' },
  unconfigured: { tone: 'indigo', message: 'Push notifications are not set up in this version of the app. You still see everything here.' },
  unsupported: { tone: 'indigo', message: 'Push notifications need the installed AgileFlow app. You still see everything here.' },
};

export default function NotificationPreferencesScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { preferences, loadPreferences, updatePreferences, error, pushStatus, updatePush } = useNotifications();
  const [savingKey, setSavingKey] = useState(null);
  const [saveError, setSaveError] = useState('');
  useEffect(() => { if (!preferences) loadPreferences(); }, [preferences, loadPreferences]);

  const pushActions = { denied: () => Linking.openSettings(), failed: () => updatePush() };

  const toggle = async (key, value) => {
    setSaveError('');
    setSavingKey(key);
    const result = await updatePreferences({ [key]: value });
    setSavingKey(null);
    if (!result.success) setSaveError(result.error);
  };

  return (
    <ScreenLayout navigation={navigation} title="Notification preferences" subtitle="Choose what reaches you, in the app and by push.">
      <Notice message={saveError} />
      {pushNotices[pushStatus] ? <Notice {...pushNotices[pushStatus]} onAction={pushActions[pushStatus]} /> : null}
      {preferences ? (
        <>
          <PremiumCard style={styles.list}>
            {options.map((option, index) => (
              <ListRow
                key={option.key}
                icon={option.icon}
                title={option.label}
                caption={option.caption}
                last={index === options.length - 1}
                right={(
                  <Switch
                    accessibilityLabel={option.label}
                    value={Boolean(preferences[option.key])}
                    onValueChange={(value) => toggle(option.key, value)}
                    disabled={Boolean(savingKey)}
                    trackColor={{ false: colors.borderStrong, true: colors.accent }}
                    thumbColor={colors.onAccent}
                    ios_backgroundColor={colors.borderStrong}
                  />
                )}
              />
            ))}
          </PremiumCard>
          <Text style={styles.note}>Sign-in and security emails are always sent.</Text>
        </>
      ) : error ? (
        <PremiumCard><ScreenState type="error" title="Could not load preferences" message={error} onRetry={loadPreferences} /></PremiumCard>
      ) : <SkeletonList count={5} height={64} />}
    </ScreenLayout>
  );
}

const useStyles = createStyles(({ typography }) => ({
  list: { paddingVertical: 4 },
  note: { ...typography.caption, textAlign: 'center', marginTop: spacing.md },
}));
