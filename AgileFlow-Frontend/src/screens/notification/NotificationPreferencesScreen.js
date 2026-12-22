import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Switch, Text, View } from 'react-native';
import { Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNotifications } from '../../context/NotificationContext';
import ScreenHeader from '../../components/common/ScreenHeader';
import { colors, radii, spacing, typography } from '../../theme';

const labels = { taskAssignments: 'Task assignments', comments: 'Task comments', joinRequests: 'Join request results', taskStatusChanges: 'Task status changes', chatMessages: 'Chat messages' };
export default function NotificationPreferencesScreen({ navigation }) {
  const { preferences, loadPreferences, updatePreferences, error } = useNotifications();
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (!preferences) loadPreferences(); }, [preferences, loadPreferences]);
  const toggle = async (key, value) => { setSaving(true); await updatePreferences({ [key]: value }); setSaving(false); };
  return <SafeAreaView style={styles.container}><View style={styles.content}><ScreenHeader navigation={navigation} title="Notification preferences" subtitle="Choose which updates reach you." />{!preferences ? <ActivityIndicator color={colors.indigo} style={styles.loading} /> : <View>{Object.keys(labels).map((key) => <View key={key} style={styles.row}><View style={styles.rowCopy}><Text style={styles.label}>{labels[key]}</Text><Text style={styles.caption}>In-app and push delivery</Text></View><Switch value={Boolean(preferences[key])} onValueChange={(value) => toggle(key, value)} disabled={saving} trackColor={{ false: colors.border, true: colors.indigoSoft }} thumbColor={colors.indigo} /> </View>)}{error ? <Text style={styles.error}>{error}</Text> : null}<Text style={styles.note}>Authentication and security messages remain unaffected.</Text></View>}</View></SafeAreaView>;
}
const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: colors.background }, content: { padding: spacing.md }, row: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: 15, marginBottom: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, rowCopy: { flex: 1 }, label: { ...typography.body, fontWeight: '700' }, caption: { ...typography.muted, fontSize: 11, marginTop: 2 }, note: { ...typography.muted, marginTop: 15 }, error: { color: colors.danger, marginTop: 10 }, loading: { marginTop: 50 } });
