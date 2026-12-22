import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useWorkspace } from '../../context/WorkspaceContext';

export default function JoinWorkspaceScreen({ navigation }) {
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [isPending, setIsPending] = useState(false);
  const { submitJoinRequest, isMutating } = useWorkspace();

  const handleJoinRequest = async () => {
    const code = joinCode.trim();

    if (!code) {
      setError('Join Code is required.');
      return;
    }

    setError('');
    const result = await submitJoinRequest(code);
    if (!result.success) {
      setError(result.error);
      return;
    }
    setIsPending(true);
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Text style={styles.backText}>‹ Back</Text>
          </TouchableOpacity>

          <View style={styles.icon}>
            <Text style={styles.iconText}>↗</Text>
          </View>
          <Text style={styles.title}>Join a Workspace</Text>
          <Text style={styles.subtitle}>Enter the Join Code shared by a Workspace Owner or Admin.</Text>

          {isPending ? (
            <View style={styles.confirmation}>
              <Text style={styles.confirmationIcon}>✓</Text>
              <Text style={styles.confirmationTitle}>Request pending</Text>
              <Text style={styles.confirmationText}>
                Your request was submitted. The Workspace Owner or Admin must accept it before you become a member.
              </Text>
              <TouchableOpacity style={styles.button} onPress={() => navigation.goBack()}>
                <Text style={styles.buttonText}>Back to Workspaces</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.form}>
              <Text style={styles.label}>Join Code</Text>
              <TextInput
                style={styles.input}
                value={joinCode}
                onChangeText={(value) => { setJoinCode(value.toUpperCase()); setError(''); }}
                placeholder="e.g. TEAM-2026"
                placeholderTextColor="#9CA3AF"
                autoCapitalize="characters"
                autoCorrect={false}
              />
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <Text style={styles.note}>Submitting a code creates a request only. You will not be added automatically.</Text>
              <TouchableOpacity style={styles.button} onPress={handleJoinRequest} disabled={isMutating}>
                <Text style={styles.buttonText}>{isMutating ? 'Submitting…' : 'Send Join Request'}</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 22 },
  backButton: { alignSelf: 'flex-start', marginBottom: 30 },
  backText: { color: '#2563EB', fontSize: 15, fontWeight: '600' },
  icon: { width: 70, height: 70, borderRadius: 21, backgroundColor: '#DBEAFE', alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 22 },
  iconText: { color: '#2563EB', fontSize: 34, fontWeight: 'bold' },
  title: { color: '#111827', fontSize: 27, fontWeight: 'bold', textAlign: 'center' },
  subtitle: { color: '#6B7280', fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 10, marginBottom: 30 },
  form: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 21 },
  label: { color: '#374151', fontSize: 14, fontWeight: '600', marginBottom: 9 },
  input: { height: 54, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 15, color: '#111827', fontSize: 16, letterSpacing: 1, marginBottom: 12 },
  error: { color: '#B91C1C', fontSize: 13, marginBottom: 10 },
  note: { color: '#9CA3AF', fontSize: 12, lineHeight: 18, marginBottom: 22 },
  button: { height: 54, borderRadius: 12, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  confirmation: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 24, alignItems: 'center' },
  confirmationIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#DCFCE7', color: '#15803D', textAlign: 'center', lineHeight: 48, fontSize: 25, fontWeight: 'bold', marginBottom: 15 },
  confirmationTitle: { color: '#111827', fontSize: 20, fontWeight: 'bold', marginBottom: 8 },
  confirmationText: { color: '#6B7280', fontSize: 14, lineHeight: 21, textAlign: 'center', marginBottom: 22 },
});
