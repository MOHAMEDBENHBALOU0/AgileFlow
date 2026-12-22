
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthentication } from '../../context/AuthenticationContext';

export default function ForgotPasswordScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const { forgotPassword } = useAuthentication();

  const handleSubmit = async () => {
    if (!email.trim()) {
      Alert.alert('Missing Email', 'Please enter your email address.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      Alert.alert('Invalid Email', 'Please enter a valid email.');
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      const result = await forgotPassword(email);
      navigation.navigate('EmailVerification', {
        email: email.trim(),
        purpose: 'password-reset',
        notice: result.message,
      });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backText}>‹ Back to Login</Text>
          </TouchableOpacity>

          <View style={styles.iconContainer}>
            <Text style={styles.icon}>✉</Text>
          </View>

          <Text style={styles.title}>Forgot Password?</Text>

          <Text style={styles.description}>
            Enter your email address and we'll help you reset your password.
          </Text>

          <View style={styles.form}>
            <Text style={styles.label}>Email Address</Text>

            <TextInput
              style={styles.input}
              placeholder="Enter your email"
              placeholderTextColor="#9CA3AF"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <TouchableOpacity
              style={[styles.button, isSubmitting && styles.disabledButton]}
              onPress={handleSubmit}
              disabled={isSubmitting}
            >
              <Text style={styles.buttonText}>{isSubmitting ? 'Sending…' : 'Continue'}</Text>
            </TouchableOpacity>
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </View>

          <TouchableOpacity
            style={styles.footer}
            onPress={() => navigation.navigate('Login')}
          >
            <Text style={styles.footerText}>
              Remember your password?{' '}
              <Text style={styles.signIn}>Sign In</Text>
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 25,
    paddingVertical: 30,
  },
  backButton: { position: 'absolute', top: 20, left: 25, zIndex: 1 },
  backText: { color: '#2563EB', fontSize: 15, fontWeight: '600' },
  iconContainer: {
    width: 75, height: 75, borderRadius: 22,
    backgroundColor: '#DBEAFE', alignItems: 'center',
    justifyContent: 'center', alignSelf: 'center', marginBottom: 25,
  },
  icon: { fontSize: 35, color: '#2563EB' },
  title: {
    fontSize: 27, fontWeight: 'bold',
    color: '#111827', textAlign: 'center',
  },
  description: {
    fontSize: 14, lineHeight: 22, color: '#6B7280',
    textAlign: 'center', marginTop: 12, marginBottom: 35,
  },
  form: { backgroundColor: '#FFFFFF', padding: 22, borderRadius: 20 },
  label: {
    fontSize: 14, fontWeight: '600',
    color: '#374151', marginBottom: 10,
  },
  input: {
    height: 52, borderWidth: 1, borderColor: '#E5E7EB',
    borderRadius: 12, paddingHorizontal: 15,
    fontSize: 14, color: '#111827', marginBottom: 22,
  },
  button: {
    height: 54, backgroundColor: '#2563EB',
    borderRadius: 12, alignItems: 'center', justifyContent: 'center',
  },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' },
  disabledButton: { opacity: 0.65 },
  error: { color: '#B91C1C', backgroundColor: '#FEF2F2', borderRadius: 10, padding: 12, marginTop: 14, fontSize: 13 },
  footer: { alignItems: 'center', marginTop: 30 },
  footerText: { color: '#6B7280', fontSize: 13 },
  signIn: { color: '#2563EB', fontWeight: 'bold' },
});
