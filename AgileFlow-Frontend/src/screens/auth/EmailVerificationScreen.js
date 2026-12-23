import React, { useEffect, useState } from 'react';
import AuthLayout from '../../components/auth/AuthLayout';
import Notice from '../../components/common/Notice';
import PremiumButton from '../../components/common/PremiumButton';
import TextField from '../../components/common/TextField';
import { useAuthentication } from '../../context/AuthenticationContext';
import { useDialog } from '../../context/DialogContext';
import useActionFeedback from '../../hooks/useActionFeedback';
import { isValidCode } from '../../utils/validation';
import { createStyles } from '../../context/ThemeContext';
import { spacing } from '../../theme';

const RESEND_SECONDS = 60; // The server ignores requests that come sooner.

export default function EmailVerificationScreen({ navigation, route }) {
  const styles = useStyles();
  const email = route.params?.email || '';
  const isReset = route.params?.purpose === 'password-reset';
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [wait, setWait] = useState(route.params?.codeSent ? RESEND_SECONDS : 0);
  const [error, setError] = useState(route.params?.error || '');
  const [notice, setNotice] = useState(route.params?.notice || '');
  const [pending, setPending] = useState(null);
  const [feedback, showFeedback] = useActionFeedback();
  const { verifyEmail, resendVerification, forgotPassword } = useAuthentication();
  const { toast } = useDialog();

  useEffect(() => {
    if (!wait) return undefined;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const handleVerify = async () => {
    if (pending) return;
    if (!isValidCode(code)) { setCodeError('Enter the 6 digits of the code.'); return; }
    if (isReset) { navigation.navigate('ResetPassword', { email, code }); return; }

    setError('');
    setPending('verify');
    try {
      await verifyEmail(email, code);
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
      setCode('');
      setWait(RESEND_SECONDS);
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
      title={isReset ? 'Enter your reset code' : 'Verify your email'}
      description={`Enter the 6-digit code for ${email || 'your account'}. It works for 10 minutes. If you cannot find the email, look in your spam folder.`}
      onBack={() => (navigation.canGoBack() ? navigation.goBack() : navigation.replace('Login'))}
    >
      {error ? <Notice message={error} /> : <Notice tone="indigo" message={notice} />}
      <TextField
        label={isReset ? 'Reset code' : 'Verification code'}
        icon="key"
        placeholder="000000"
        value={code}
        onChangeText={(value) => { setCode(value.replace(/[^0-9]/g, '').slice(0, 6)); setCodeError(''); setError(''); }}
        error={codeError}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        inputStyle={styles.code}
        onClear={() => setCode('')}
        onSubmitEditing={handleVerify}
      />
      <PremiumButton label={isReset ? 'Continue' : 'Verify email'} loadingLabel="Verifying…" loading={pending === 'verify'} disabled={pending === 'resend'} feedback={feedback} feedbackLabel="Could not verify" onPress={handleVerify} />
      <PremiumButton label={wait ? `Resend code in ${wait} s` : 'Resend code'} loadingLabel="Sending…" variant="ghost" icon="refresh-cw" loading={pending === 'resend'} disabled={pending === 'verify' || wait > 0} style={styles.resend} onPress={handleResend} />
    </AuthLayout>
  );
}

const useStyles = createStyles(() => ({
  code: { fontSize: 22, fontWeight: '600', letterSpacing: 8, fontVariant: ['tabular-nums'] },
  resend: { marginTop: spacing.xs },
}));
