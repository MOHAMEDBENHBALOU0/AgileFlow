import React, { useState } from 'react';
import {
  Alert,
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
import { useAuthentication } from '../../context/AuthenticationContext';

export default function EmailVerificationScreen({ navigation, route }) {
  const email = route.params?.email || '';
  const purpose = route.params?.purpose || 'registration';
  const [token, setToken] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const { verifyEmail, resendVerification, forgotPassword } = useAuthentication();

  const handleVerify = async () => {
    if (!/^[a-f0-9]{64}$/i.test(token)) {
      setError('Enter the 64-character hexadecimal token from the development email log.');
      return;
    }

    if (purpose === 'password-reset') {
      navigation.navigate('ResetPassword', { email, token });
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      await verifyEmail(token);
      Alert.alert('Verification Complete', 'Your email has been verified. You can now sign in.', [
        { text: 'Continue', onPress: () => navigation.replace('Login') },
      ]);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setIsSubmitting(true);
    try {
      const result = purpose === 'password-reset'
        ? await forgotPassword(email)
        : await resendVerification(email);
      Alert.alert('Verification Email', result.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Text style={styles.backText}>‹ Back</Text>
          </TouchableOpacity>

          <View style={styles.iconContainer}>
            <Text style={styles.icon}>✉</Text>
          </View>

          <Text style={styles.title}>{purpose === 'password-reset' ? 'Enter reset token' : 'Verify your email'}</Text>
          <Text style={styles.description}>
            Enter the 64-character token for{`\n`}
            <Text style={styles.email}>{email || 'your email address'}</Text>
          </Text>

          <View style={styles.form}>
            <Text style={styles.label}>Verification Token</Text>
            <TextInput
              style={styles.codeInput}
              value={token}
              onChangeText={(value) => setToken(value.replace(/[^a-f0-9]/gi, '').slice(0, 64))}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={64}
              placeholder="Paste your token"
              placeholderTextColor="#9CA3AF"
            />

            <TouchableOpacity style={styles.button} onPress={handleVerify}>
              <Text style={styles.buttonText}>{isSubmitting ? 'Working…' : 'Verify'}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.resendButton} onPress={handleResend} disabled={isSubmitting}>
              <Text style={styles.resendText}>Resend code</Text>
            </TouchableOpacity>
            <Text style={styles.helpText}>For local development, enable DEV_AUTH_EMAILS=true and copy the token printed by the backend.</Text>
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 25 },
  backButton: { alignSelf: 'flex-start', marginBottom: 25 },
  backText: { color: '#2563EB', fontSize: 15, fontWeight: '600' },
  iconContainer: {
    width: 75, height: 75, borderRadius: 22, backgroundColor: '#DBEAFE',
    alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 25,
  },
  icon: { fontSize: 34, color: '#2563EB' },
  title: { fontSize: 27, fontWeight: 'bold', color: '#111827', textAlign: 'center' },
  description: { fontSize: 14, lineHeight: 22, color: '#6B7280', textAlign: 'center', marginTop: 12, marginBottom: 30 },
  email: { color: '#111827', fontWeight: '600' },
  form: { backgroundColor: '#FFFFFF', padding: 22, borderRadius: 20 },
  label: { fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 10 },
  codeInput: { height: 58, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 15, fontSize: 24, letterSpacing: 8, textAlign: 'center', color: '#111827', marginBottom: 22 },
  button: { height: 54, backgroundColor: '#2563EB', borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' },
  resendButton: { alignItems: 'center', marginTop: 22 },
  resendText: { color: '#2563EB', fontWeight: '600', fontSize: 14 },
  helpText: { color: '#6B7280', fontSize: 12, lineHeight: 17, marginTop: 16 },
  error: { color: '#B91C1C', backgroundColor: '#FEF2F2', borderRadius: 10, padding: 12, marginTop: 14, fontSize: 13 },
});
