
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

export default function ResetPasswordScreen({ navigation, route }) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const { resetPassword } = useAuthentication();
  const token = route.params?.token || '';

  const handleReset = async () => {
    if (!password || !confirmPassword) {
      Alert.alert('Missing Information', 'Please fill in both fields.');
      return;
    }

    if (password.length < 8 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      Alert.alert('Weak Password', 'Use 8–72 characters with a lowercase letter, uppercase letter, and number.');
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert('Password Mismatch', 'Passwords do not match.');
      return;
    }

    if (!/^[a-f0-9]{64}$/i.test(token)) {
      setError('The reset token is missing or invalid. Request a new password reset email.');
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      await resetPassword(token, password, confirmPassword);
      Alert.alert('Password Reset', 'Your password has been updated. You can now sign in.', [
        { text: 'Go to Login', onPress: () => navigation.replace('Login') },
      ]);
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
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backText}>‹ Back</Text>
          </TouchableOpacity>

          <View style={styles.iconContainer}>
            <Text style={styles.icon}>🔒</Text>
          </View>

          <Text style={styles.title}>Reset Password</Text>

          <Text style={styles.description}>
            Create a new password for your AgileFlow account.
          </Text>

          <View style={styles.form}>
            <Text style={styles.label}>New Password</Text>

            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                placeholder="Enter new password"
                placeholderTextColor="#9CA3AF"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
              />

              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
              >
                <Text style={styles.showText}>
                  {showPassword ? 'Hide' : 'Show'}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.hint}>Minimum 8 characters.</Text>

            <Text style={styles.label}>Confirm New Password</Text>

            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                placeholder="Confirm new password"
                placeholderTextColor="#9CA3AF"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showConfirm}
              />

              <TouchableOpacity
                onPress={() => setShowConfirm(!showConfirm)}
              >
                <Text style={styles.showText}>
                  {showConfirm ? 'Hide' : 'Show'}
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.button, isSubmitting && styles.disabledButton]}
              onPress={handleReset}
              disabled={isSubmitting}
            >
              <Text style={styles.buttonText}>{isSubmitting ? 'Updating…' : 'Update Password'}</Text>
            </TouchableOpacity>
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 25,
    paddingVertical: 30,
  },
  backButton: {
    position: 'absolute',
    top: 20,
    left: 25,
  },
  backText: {
    color: '#2563EB',
    fontSize: 15,
    fontWeight: '600',
  },
  iconContainer: {
    width: 75,
    height: 75,
    borderRadius: 22,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 25,
  },
  icon: {
    fontSize: 32,
  },
  title: {
    fontSize: 27,
    fontWeight: 'bold',
    color: '#111827',
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    lineHeight: 22,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 30,
  },
  form: {
    backgroundColor: '#FFFFFF',
    padding: 22,
    borderRadius: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 10,
  },
  inputContainer: {
    height: 52,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    marginBottom: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: '#111827',
  },
  showText: {
    color: '#2563EB',
    fontWeight: '600',
    fontSize: 13,
  },
  hint: {
    color: '#9CA3AF',
    fontSize: 12,
    marginBottom: 22,
  },
  button: {
    height: 54,
    backgroundColor: '#2563EB',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 15,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  disabledButton: { opacity: 0.65 },
  error: { color: '#B91C1C', backgroundColor: '#FEF2F2', borderRadius: 10, padding: 12, marginTop: 14, fontSize: 13 },
});
