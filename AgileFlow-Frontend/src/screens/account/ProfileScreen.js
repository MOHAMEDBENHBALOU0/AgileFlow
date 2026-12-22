import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthentication } from '../../context/AuthenticationContext';
import ScreenHeader from '../../components/common/ScreenHeader';
import AppIcon from '../../components/common/AppIcon';
import { colors, radii, spacing, typography } from '../../theme';

export default function ProfileScreen({ navigation }) {
  const { user } = useAuthentication();
  const name = user?.fullName || user?.name || 'AgileFlow user';
  return <SafeAreaView style={styles.container}><View style={styles.content}><ScreenHeader navigation={navigation} title="My profile" subtitle="Your AgileFlow account" /><View style={styles.hero}><View style={styles.avatar}><Text style={styles.avatarText}>{name.slice(0, 1).toUpperCase()}</Text></View><Text style={styles.name}>{name}</Text><Text style={styles.email}>{user?.email || ''}</Text></View><View style={styles.card}><Row icon="user" label="Account name" value={name} /><Row icon="mail" label="Email address" value={user?.email || 'Not available'} /><Row icon="globe" label="Language" value="English" /></View><Pressable style={styles.settings} onPress={() => navigation.navigate('NotificationPreferences')}><AppIcon name="sliders" size={17} color={colors.indigo} /><Text style={styles.settingsText}>Notification settings</Text><AppIcon name="chevron-right" size={18} color={colors.textMuted} /></Pressable></View></SafeAreaView>;
}

function Row({ icon, label, value }) { return <View style={styles.row}><View style={styles.rowIcon}><AppIcon name={icon} size={16} color={colors.indigo} /></View><View style={styles.rowCopy}><Text style={styles.label}>{label}</Text><Text style={styles.value} numberOfLines={1}>{value}</Text></View></View>; }

const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: colors.background }, content: { padding: spacing.md }, hero: { alignItems: 'center', backgroundColor: colors.navy, borderRadius: radii.lg, padding: spacing.xl, marginBottom: spacing.md }, avatar: { width: 72, height: 72, borderRadius: 24, backgroundColor: colors.indigo, alignItems: 'center', justifyContent: 'center', marginBottom: 12 }, avatarText: { color: colors.surface, fontSize: 30, fontWeight: '800' }, name: { color: colors.surface, fontSize: 20, fontWeight: '800' }, email: { color: '#C9D2F6', fontSize: 12, marginTop: 5 }, card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, paddingHorizontal: spacing.md }, row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: colors.border }, rowIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.indigoSoft, alignItems: 'center', justifyContent: 'center', marginRight: 10 }, rowCopy: { flex: 1 }, label: { ...typography.muted, fontSize: 11 }, value: { ...typography.body, fontWeight: '800', marginTop: 2 }, settings: { marginTop: spacing.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: spacing.md, flexDirection: 'row', alignItems: 'center', gap: 10 }, settingsText: { flex: 1, color: colors.navySoft, fontWeight: '800' } });
