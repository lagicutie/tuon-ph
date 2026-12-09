import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { AuthScreen } from '@/components/auth/auth-screen';
import { AuthNote, TextLink } from '@/components/auth/auth-text';
import { BrandButton } from '@/components/auth/brand-button';
import { FormMessage } from '@/components/auth/form-message';
import { OtpInput } from '@/components/auth/otp-input';
import { OTP_LENGTH, friendlyAuthError, validateOtp } from '@/lib/auth-validation';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth-provider';

/** Supabase allows a new code once every 60 seconds. */
const RESEND_COOLDOWN_SECONDS = 60;

export default function VerifyCodeScreen() {
  const { email = '' } = useLocalSearchParams<{ email?: string }>();
  const { setRecoveringPassword } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  if (!email) {
    return (
      <AuthScreen title="Verify your email">
        <FormMessage message="We lost track of your email. Please start again." />
        <BrandButton label="Back to Forgot password" onPress={() => router.replace('/forgot-password')} />
      </AuthScreen>
    );
  }

  const handleVerify = async () => {
    const codeError = validateOtp(code);
    setError(codeError);
    setInfo(null);
    if (codeError) return;

    setVerifying(true);
    // Verifying logs the user in; keep them on the auth screens until the new password is saved.
    setRecoveringPassword(true);
    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({ email, token: code, type: 'recovery' });
      if (verifyError) throw verifyError;
      router.replace('/new-password');
    } catch (e) {
      setRecoveringPassword(false);
      setError(friendlyAuthError(e));
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setError(null);
    try {
      const { error: resendError } = await supabase.auth.resetPasswordForEmail(email);
      if (resendError) throw resendError;
      setInfo('A new code is on its way.');
      setCode('');
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (e) {
      setError(friendlyAuthError(e));
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthScreen
      title="Verify your email"
      showIllustration
      subtitle={`Enter the ${OTP_LENGTH}-digit code sent to ${email}`}>
      <OtpInput value={code} onChange={setCode} hasError={!!error} />
      <FormMessage message={error} />
      <FormMessage message={info} tone="info" />
      <TextLink
        label={cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
        onPress={handleResend}
        disabled={cooldown > 0 || resending}
      />
      <BrandButton label="Verify" onPress={handleVerify} loading={verifying} />
      <AuthNote>Can’t find it? Check your spam folder.</AuthNote>
    </AuthScreen>
  );
}
