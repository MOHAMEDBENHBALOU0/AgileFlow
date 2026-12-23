import React, { useState } from 'react';
import AuthLayout from '../../components/auth/AuthLayout';
import Notice from '../../components/common/Notice';
import PremiumButton from '../../components/common/PremiumButton';
import TextField from '../../components/common/TextField';
import { useAuthentication } from '../../context/AuthenticationContext';
import useActionFeedback from '../../hooks/useActionFeedback';
import { validateEmail } from '../../utils/validation';

export default function ForgotPasswordScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, showFeedback] = useActionFeedback();
  const { forgotPassword } = useAuthentication();

  const handleSubmit = async () => {
    if (isSubmitting) return;
    const problem = validateEmail(email);
    setErrors(problem || {});
    if (problem) return;

    setIsSubmitting(true);
    try {
      const result = await forgotPassword(email);
      navigation.navigate('EmailVerification', { email: email.trim(), purpose: 'password-reset', codeSent: true, notice: result.message });
    } catch (requestError) {
      setErrors({ form: requestError.message });
      showFeedback('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      icon="key"
      title="Forgot your password?"
      description="Enter your account email and we will send you a 6-digit code."
      onBack={() => navigation.goBack()}
      footerText="Remember your password?"
      footerAction="Sign in"
      onFooter={() => navigation.navigate('Login')}
    >
      <Notice message={errors.form} />
      <TextField label="Email address" icon="mail" placeholder="name@company.com" value={email} onChangeText={(value) => { setEmail(value); setErrors({}); }} error={errors.email} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" returnKeyType="send" onSubmitEditing={handleSubmit} />
      <PremiumButton label="Send code" loadingLabel="Sending…" loading={isSubmitting} feedback={feedback} feedbackLabel="Could not send" onPress={handleSubmit} />
    </AuthLayout>
  );
}
