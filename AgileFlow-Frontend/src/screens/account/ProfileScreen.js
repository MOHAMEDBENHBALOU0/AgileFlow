import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AppIcon from '../../components/common/AppIcon';
import Avatar from '../../components/common/Avatar';
import Badge from '../../components/common/Badge';
import ListRow from '../../components/common/ListRow';
import Notice from '../../components/common/Notice';
import PersonAvatar from '../../components/common/PersonAvatar';
import PremiumButton from '../../components/common/PremiumButton';
import PremiumCard from '../../components/common/PremiumCard';
import PressableScale from '../../components/common/PressableScale';
import { ScreenLayout } from '../../components/common/ScreenLayout';
import { useAuthentication } from '../../context/AuthenticationContext';
import { useDialog } from '../../context/DialogContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { pickSquareImage } from '../../services/imageService';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { radii, spacing } from '../../theme';

export default function ProfileScreen({ navigation }) {
  const { colors, gradients } = useTheme();
  const styles = useStyles();
  const { user, updateAvatar } = useAuthentication();
  const { toast } = useDialog();
  const { workspaces } = useWorkspace();
  const name = user?.fullName || user?.name || 'AgileFlow user';
  const roleIn = (workspace) => workspace.role || workspace.members?.find((member) => Number(member.id) === Number(user?.id))?.role;

  // The picked photo is only a preview until it is saved.
  const [picked, setPicked] = useState(null);
  const [progress, setProgress] = useState(null);
  const [photoError, setPhotoError] = useState('');
  const saving = progress != null;

  const choosePhoto = async () => {
    setPhotoError('');
    const { asset, error } = await pickSquareImage();
    if (error) setPhotoError(error);
    else if (asset) setPicked(asset);
  };

  const cancelPhoto = () => { setPicked(null); setPhotoError(''); };

  const savePhoto = async () => {
    setPhotoError('');
    setProgress(0);
    const result = await updateAvatar(picked, (value) => setProgress(value ?? 0));
    setProgress(null);
    if (!result.success) { setPhotoError(result.error); return; }
    setPicked(null);
    toast('Profile photo updated.');
  };

  return (
    <ScreenLayout navigation={navigation} title="My profile" action={{ icon: 'settings', label: 'Open settings', onPress: () => navigation.navigate('AccountSettings') }}>
      <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <PressableScale accessibilityLabel={picked ? 'Choose another photo' : 'Change profile photo'} disabled={saving} onPress={choosePhoto}>
          {picked ? <Avatar name={name} uri={picked.uri} size={96} /> : <PersonAvatar userId={user?.id} name={name} size={96} />}
          <View style={styles.camera}><AppIcon name="camera" size={16} color={colors.onAccent} /></View>
        </PressableScale>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.email}>{user?.email || ''}</Text>
        {picked ? (
          <View style={styles.photoActions}>
            <PremiumButton size="sm" label="Cancel" variant="outline" disabled={saving} style={styles.photoAction} onPress={cancelPhoto} />
            <PremiumButton size="sm" label="Save photo" loadingLabel={progress ? `Saving ${progress}%` : 'Saving…'} icon="check" loading={saving} style={styles.photoAction} onPress={savePhoto} />
          </View>
        ) : null}
        <Notice message={photoError} style={styles.photoNotice} />
      </LinearGradient>

      <Text style={styles.heading}>Account</Text>
      <PremiumCard style={styles.list}>
        <ListRow icon="user" title={name} caption="Full name" />
        <ListRow icon="mail" title={user?.email || 'Not available'} caption="Email address" />
        <ListRow icon="globe" title="English" caption="Language" last />
      </PremiumCard>

      {workspaces.length ? (
        <>
          <Text style={styles.heading}>Workspaces</Text>
          <PremiumCard style={styles.list}>
            {workspaces.map((workspace, index) => {
              const role = roleIn(workspace);
              return (
                <ListRow
                  key={workspace.id}
                  icon="briefcase"
                  title={workspace.name}
                  right={role ? <View><Badge label={role} tone={role === 'Owner' ? 'violet' : role === 'Admin' ? 'indigo' : 'neutral'} /></View> : null}
                  last={index === workspaces.length - 1}
                  onPress={() => navigation.navigate('ProjectOverview', { workspaceId: workspace.id })}
                />
              );
            })}
          </PremiumCard>
        </>
      ) : null}
    </ScreenLayout>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  hero: { alignItems: 'center', borderRadius: radii.lg, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.borderStrong, padding: spacing.xl },
  camera: { position: 'absolute', right: -6, bottom: -6, width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: colors.surface, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  photoActions: { alignSelf: 'stretch', flexDirection: 'row', gap: 10, marginTop: spacing.md },
  photoAction: { flex: 1 },
  photoNotice: { alignSelf: 'stretch', marginTop: spacing.md, marginBottom: 0 },
  name: { ...typography.title, textAlign: 'center', marginTop: spacing.md },
  email: { ...typography.muted, color: colors.navySoft, marginTop: 2 },
  heading: { ...typography.section, marginTop: spacing.lg, marginBottom: spacing.sm },
  list: { paddingVertical: 4 },
}));
