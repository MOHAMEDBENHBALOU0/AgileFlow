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

export default function EmailVerificationScreen({ navigation, route }) {
  const email = route.params?.email || '';
  const purpose = route.params?.purpose || 'registration';
  const [code, setCode] = useState('');

  const handleVerify = () => {
    if (code.length !== 6) {
      Alert.alert('Invalid Code', 'Please enter the 6-digit code.');
      return;
    }

    // This is a local-only flow. The code is not sent or validated by a backend yet.
    if (purpose === 'password-reset') {
      navigation.navigate('ResetPassword', { email });
      return;
    }

    Alert.alert(
      'Verification Complete',
      'The verification flow is simulated locally. Backend verification is not connected yet.',
      [{ text: 'Continue', onPress: () => navigation.navigate('Login') }]
    );
  };

  const handleResend = () => {
    Alert.alert(
      'Resend Code',
      'Code delivery is simulated locally until the backend is connected.'
    );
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

          <Text style={styles.title}>Verify your email</Text>
          <Text style={styles.description}>
            Enter the 6-digit code for{`\n`}
            <Text style={styles.email}>{email || 'your email address'}</Text>
          </Text>

          <View style={styles.form}>
            <Text style={styles.label}>Verification Code</Text>
            <TextInput
              style={styles.codeInput}
              value={code}
              onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))}
              keyboardType="number-pad"
              maxLength={6}
              inputMode="numeric"
              textContentType="oneTimeCode"
              placeholder="000000"
              placeholderTextColor="#9CA3AF"
              autoFocus
            />

            <TouchableOpacity style={styles.button} onPress={handleVerify}>
              <Text style={styles.buttonText}>Verify</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.resendButton} onPress={handleResend}>
              <Text style={styles.resendText}>Resend code</Text>
            </TouchableOpacity>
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
});
