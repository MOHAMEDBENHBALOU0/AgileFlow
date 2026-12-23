import React, { useState } from 'react';
import { Text } from 'react-native';
import AuthLayout from '../../components/auth/AuthLayout';
import Notice from '../../components/common/Notice';
import PremiumButton from '../../components/common/PremiumButton';
import TextField from '../../components/common/TextField';
import { useAuthentication } from '../../context/AuthenticationContext';
import { useDialog } from '../../context/DialogContext';
import useActionFeedback from '../../hooks/useActionFeedback';
import { isValidToken } from '../../utils/validation';
import { createStyles } from '../../context/ThemeContext';
import { spacing } from '../../theme';

export default function EmailVerificationScreen({ navigation, route }) {
  const styles = useStyles();
  const email = route.params?.email || '';
  const isReset = route.params?.purpose === 'password-reset';
  const [token, setToken] = useState('');
  const [tokenError, setTokenError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(route.params?.notice || '');
  const [pending, setPending] = useState(null);
  const [feedback, showFeedback] = useActionFeedback();
  const { verifyEmail, resendVerification, forgotPassword } = useAuthentication();
  const { toast } = useDialog();

  const handleVerify = async () => {
    if (pending) return;
    if (!isValidToken(token)) { setTokenError('Paste the full 64-character token from the email.'); return; }
    if (isReset) { navigation.navigate('ResetPassword', { email, token }); return; }

    setError('');
    setPending('verify');
    try {
      await verifyEmail(token);
      toast('Your email is verified. You can now sign in.');
      navigation.replace('Login');
    } catch (requestError) {
      setError(requestError.message);
      showFeedback('error');
    } finally {
      setPending(null);
    }
  };

  const handleResend = async () => {
    setError('');
    setPending('resend');
    try {
      const result = isReset ? await forgotPassword(email) : await resendVerification(email);
      setNotice(result.message);
    } catch (requestError) {
      setNotice('');
      setError(requestError.message);
    } finally {
      setPending(null);
    }
  };

  return (
    <AuthLayout
      icon="mail"
      title={isReset ? 'Enter your reset token' : 'Verify your email'}
      description={`We sent a 64-character token to ${email || 'your email address'}.`}
      onBack={() => (navigation.canGoBack() ? navigation.goBack() : navigation.replace('Login'))}
    >
      {error ? <Notice message={error} /> : <Notice tone="indigo" message={notice} />}
      <TextField
        label={isReset ? 'Reset token' : 'Verification token'}
        icon="key"
        placeholder="Paste your token"
        value={token}
        onChangeText={(value) => { setToken(value.replace(/[^a-f0-9]/gi, '').slice(0, 64)); setTokenError(''); }}
        error={tokenError}
        showCount
        maxLength={64}
        autoCapitalize="none"
        autoCorrect={false}
        onClear={() => setToken('')}
        onSubmitEditing={handleVerify}
      />
      <PremiumButton label={isReset ? 'Continue' : 'Verify email'} loadingLabel="Verifying…" loading={pending === 'verify'} disabled={pending === 'resend'} feedback={feedback} feedbackLabel="Could not verify" onPress={handleVerify} />
      <PremiumButton label="Resend token" loadingLabel="Sending…" variant="ghost" icon="refresh-cw" loading={pending === 'resend'} disabled={pending === 'verify'} style={styles.resend} onPress={handleResend} />
      {__DEV__ ? <Text style={styles.help}>Development: set DEV_AUTH_EMAILS=true and copy the token printed by the backend.</Text> : null}
    </AuthLayout>
  );
}

const useStyles = createStyles(({ typography }) => ({
  resend: { marginTop: spacing.xs },
  help: { ...typography.caption, textAlign: 'center', marginTop: spacing.sm },
}));
