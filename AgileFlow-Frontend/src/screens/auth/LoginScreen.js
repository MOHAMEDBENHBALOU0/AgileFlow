import React, { useRef, useState } from 'react';
import { Pressable, Text } from 'react-native';
import AuthLayout from '../../components/auth/AuthLayout';
import Notice from '../../components/common/Notice';
import PremiumButton from '../../components/common/PremiumButton';
import TextField from '../../components/common/TextField';
import { useAuthentication } from '../../context/AuthenticationContext';
import useActionFeedback from '../../hooks/useActionFeedback';
import { validateEmail } from '../../utils/validation';
import { createStyles } from '../../context/ThemeContext';
import { spacing } from '../../theme';

export default function LoginScreen({ navigation }) {
  const styles = useStyles();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, showFeedback] = useActionFeedback();
  const passwordRef = useRef(null);
  const { login } = useAuthentication();

  const handleLogin = async () => {
    if (isSubmitting) return;
    const problems = { ...validateEmail(email), ...(password ? {} : { password: 'Enter your password.' }) };
    setErrors(problems);
    if (Object.keys(problems).length) return;

    setIsSubmitting(true);
    try {
      await login(email, password);
    } catch (requestError) {
      setErrors({ form: requestError.message, unverified: requestError.code === 'EMAIL_NOT_VERIFIED' });
      showFeedback('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      description="Sign in to AgileFlow to pick up where your team left off."
      footerText="New to AgileFlow?"
      footerAction="Create an account"
      onFooter={() => navigation.navigate('Register')}
    >
      <Notice message={errors.form} actionLabel="Enter code" onAction={errors.unverified ? () => navigation.navigate('EmailVerification', { email: email.trim(), purpose: 'registration' }) : undefined} />
      <TextField
        label="Email address"
        icon="mail"
        placeholder="name@company.com"
        value={email}
        onChangeText={(value) => { setEmail(value); setErrors({}); }}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="username"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <TextField
        ref={passwordRef}
        label="Password"
        icon="lock"
        placeholder="Your password"
        value={password}
        onChangeText={(value) => { setPassword(value); setErrors({}); }}
        error={errors.password}
        secure
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={handleLogin}
        style={styles.password}
      />
      <Pressable hitSlop={10} accessibilityRole="link" style={styles.forgot} onPress={() => navigation.navigate('ForgotPassword')}>
        <Text style={styles.forgotText}>Forgot password?</Text>
      </Pressable>
      <PremiumButton label="Sign in" loadingLabel="Signing in…" loading={isSubmitting} feedback={feedback} feedbackLabel="Could not sign in" onPress={handleLogin} />
    </AuthLayout>
  );
}

const useStyles = createStyles(({ colors }) => ({
  password: { marginBottom: spacing.sm },
  forgot: { alignSelf: 'flex-end', marginBottom: spacing.lg },
  forgotText: { color: colors.indigo, fontSize: 13, fontWeight: '600' },
}));
