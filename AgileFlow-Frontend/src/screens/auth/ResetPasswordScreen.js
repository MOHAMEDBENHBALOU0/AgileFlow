import React, { useRef, useState } from 'react';
import AuthLayout from '../../components/auth/AuthLayout';
import Notice from '../../components/common/Notice';
import PremiumButton from '../../components/common/PremiumButton';
import TextField from '../../components/common/TextField';
import { useAuthentication } from '../../context/AuthenticationContext';
import { useDialog } from '../../context/DialogContext';
import useActionFeedback from '../../hooks/useActionFeedback';
import { isValidToken, validateNewPassword } from '../../utils/validation';

export default function ResetPasswordScreen({ navigation, route }) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, showFeedback] = useActionFeedback();
  const confirmRef = useRef(null);
  const { resetPassword } = useAuthentication();
  const { toast } = useDialog();
  const token = route.params?.token || '';

  const handleReset = async () => {
    if (isSubmitting) return;
    const problem = validateNewPassword(password, confirmPassword)
      || (isValidToken(token) ? null : { form: 'The reset token is missing or invalid. Request a new password reset email.' });
    setErrors(problem || {});
    if (problem) return;

    setIsSubmitting(true);
    try {
      await resetPassword(token, password, confirmPassword);
      toast('Your password is updated. You can now sign in.');
      navigation.replace('Login');
    } catch (requestError) {
      setErrors({ form: requestError.message });
      showFeedback('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout icon="lock" title="Set a new password" description="Choose a password you do not use anywhere else." onBack={() => navigation.goBack()}>
      <Notice message={errors.form} />
      <TextField label="New password" icon="lock" placeholder="Create a password" value={password} onChangeText={(value) => { setPassword(value); setErrors({}); }} error={errors.password} hint="At least 8 characters, with upper and lower case letters and a number." secure autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => confirmRef.current?.focus()} />
      <TextField ref={confirmRef} label="Confirm new password" icon="lock" placeholder="Repeat your password" value={confirmPassword} onChangeText={(value) => { setConfirmPassword(value); setErrors({}); }} error={errors.confirmPassword} secure autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" returnKeyType="go" onSubmitEditing={handleReset} />
      <PremiumButton label="Update password" loadingLabel="Updating…" loading={isSubmitting} feedback={feedback} feedbackLabel="Could not update" onPress={handleReset} />
    </AuthLayout>
  );
}
