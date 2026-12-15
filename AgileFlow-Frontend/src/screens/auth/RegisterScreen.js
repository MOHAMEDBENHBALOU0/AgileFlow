
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function RegisterScreen({ navigation }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleRegister = () => {
    if (!name.trim() || !email.trim() || !password) {
      Alert.alert('Missing Information', 'Please fill in all fields.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      Alert.alert('Invalid Email', 'Please enter a valid email.');
      return;
    }

    if (password.length < 8) {
      Alert.alert('Weak Password', 'Password must contain at least 8 characters.');
      return;
    }

    navigation.navigate('EmailVerification', {
      email: email.trim(),
      purpose: 'registration',
    });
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

          <View style={styles.logoContainer}>
            <View style={styles.logo}>
              <Text style={styles.logoText}>A</Text>
            </View>
            <Text style={styles.brand}>AgileFlow</Text>
            <Text style={styles.subtitle}>
              Manage your team. Achieve more.
            </Text>
          </View>

          <View style={styles.form}>
            <Text style={styles.title}>Create account</Text>
            <Text style={styles.description}>
              Join AgileFlow and start managing your projects.
            </Text>

            <Text style={styles.label}>Full Name</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your full name"
              placeholderTextColor="#9CA3AF"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
            />

            <Text style={styles.label}>Email Address</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your email"
              placeholderTextColor="#9CA3AF"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <Text style={styles.label}>Password</Text>
            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Create a password"
                placeholderTextColor="#9CA3AF"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
              >
                <Text style={styles.showPassword}>
                  {showPassword ? 'Hide' : 'Show'}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.hint}>Use at least 8 characters.</Text>

            <TouchableOpacity
              style={styles.registerButton}
              onPress={handleRegister}
            >
              <Text style={styles.registerButtonText}>Create Account</Text>
            </TouchableOpacity>

            <View style={styles.footer}>
              <Text style={styles.footerText}>
                Already have an account?{' '}
              </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                <Text style={styles.loginText}>Sign In</Text>
              </TouchableOpacity>
            </View>
          </View>

          <Text style={styles.bottomText}>
            AgileFlow V1.0 • 2026–2027
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { flexGrow: 1, paddingHorizontal: 25, paddingVertical: 20 },
  backButton: { alignSelf: 'flex-start', marginBottom: 20 },
  backText: { color: '#2563EB', fontSize: 15, fontWeight: '600' },
  logoContainer: { alignItems: 'center', marginBottom: 30 },
  logo: {
    width: 55, height: 55, borderRadius: 17,
    backgroundColor: '#2563EB', justifyContent: 'center',
    alignItems: 'center', marginBottom: 10,
  },
  logoText: { color: '#FFFFFF', fontSize: 32, fontWeight: 'bold' },
  brand: { fontSize: 27, fontWeight: 'bold', color: '#111827' },
  subtitle: { color: '#6B7280', fontSize: 13, marginTop: 5 },
  form: { backgroundColor: '#FFFFFF', padding: 22, borderRadius: 20 },
  title: { fontSize: 25, fontWeight: 'bold', color: '#111827' },
  description: {
    fontSize: 13, color: '#6B7280',
    marginTop: 8, marginBottom: 25, lineHeight: 20,
  },
  label: {
    fontSize: 14, fontWeight: '600',
    color: '#374151', marginBottom: 9,
  },
  input: {
    height: 52, borderWidth: 1, borderColor: '#E5E7EB',
    borderRadius: 12, paddingHorizontal: 15,
    fontSize: 14, marginBottom: 19,
    color: '#111827', backgroundColor: '#FFFFFF',
  },
  passwordContainer: {
    height: 52, borderWidth: 1, borderColor: '#E5E7EB',
    borderRadius: 12, flexDirection: 'row',
    alignItems: 'center', paddingHorizontal: 15, marginBottom: 5,
  },
  passwordInput: { flex: 1, fontSize: 14, color: '#111827' },
  showPassword: { color: '#2563EB', fontWeight: '600', fontSize: 13 },
  hint: { color: '#9CA3AF', fontSize: 12, marginBottom: 25 },
  registerButton: {
    height: 54, backgroundColor: '#2563EB',
    borderRadius: 12, justifyContent: 'center', alignItems: 'center',
  },
  registerButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' },
  footer: {
    flexDirection: 'row', justifyContent: 'center', marginTop: 25,
  },
  footerText: { color: '#6B7280', fontSize: 13 },
  loginText: { color: '#2563EB', fontWeight: 'bold', fontSize: 13 },
  bottomText: {
    textAlign: 'center', color: '#9CA3AF',
    fontSize: 11, marginTop: 25,
  },
});
