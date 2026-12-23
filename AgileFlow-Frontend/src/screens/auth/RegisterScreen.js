import React, { useRef, useState } from 'react';
import AuthLayout from '../../components/auth/AuthLayout';
import Notice from '../../components/common/Notice';
import PremiumButton from '../../components/common/PremiumButton';
import TextField from '../../components/common/TextField';
import { useAuthentication } from '../../context/AuthenticationContext';
import useActionFeedback from '../../hooks/useActionFeedback';
import { validateEmail, validateNewPassword } from '../../utils/validation';

const initialValues = { name: '', email: '', password: '', confirmPassword: '' };

export default function RegisterScreen({ navigation }) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, showFeedback] = useActionFeedback();
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);
  const { register } = useAuthentication();

  const setValue = (key) => (value) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined, form: undefined }));
  };

  const handleRegister = async () => {
    if (isSubmitting) return;
    const problems = {
      ...(values.name.trim() ? {} : { name: 'Enter your full name.' }),
      ...validateEmail(values.email),
      ...validateNewPassword(values.password, values.confirmPassword),
    };
    setErrors(problems);
    if (Object.keys(problems).length) return;

    setIsSubmitting(true);
    const email = values.email.trim();
    try {
      const result = await register({ fullName: values.name.trim(), email, password: values.password, confirmPassword: values.confirmPassword });
      navigation.replace('EmailVerification', { email, purpose: 'registration', codeSent: result.emailSent, error: result.emailSent ? '' : result.message });
    } catch (requestError) {
      setErrors({ form: requestError.message });
      showFeedback('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      description="Plan, track and deliver work with your team."
      onBack={() => navigation.goBack()}
      footerText="Already have an account?"
      footerAction="Sign in"
      onFooter={() => navigation.navigate('Login')}
    >
      <Notice message={errors.form} />
      <TextField label="Full name" icon="user" placeholder="Your full name" value={values.name} onChangeText={setValue('name')} error={errors.name} autoCapitalize="words" autoComplete="name" textContentType="name" returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => emailRef.current?.focus()} />
      <TextField ref={emailRef} label="Email address" icon="mail" placeholder="name@company.com" value={values.email} onChangeText={setValue('email')} error={errors.email} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => passwordRef.current?.focus()} />
      <TextField ref={passwordRef} label="Password" icon="lock" placeholder="Create a password" value={values.password} onChangeText={setValue('password')} error={errors.password} hint="At least 8 characters, with upper and lower case letters and a number." secure autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => confirmRef.current?.focus()} />
      <TextField ref={confirmRef} label="Confirm password" icon="lock" placeholder="Repeat your password" value={values.confirmPassword} onChangeText={setValue('confirmPassword')} error={errors.confirmPassword} secure autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" returnKeyType="go" onSubmitEditing={handleRegister} />
      <PremiumButton label="Create account" loadingLabel="Creating account…" loading={isSubmitting} feedback={feedback} feedbackLabel="Could not create account" onPress={handleRegister} />
    </AuthLayout>
  );
}
