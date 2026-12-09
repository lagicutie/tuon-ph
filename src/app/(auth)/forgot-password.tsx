import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { AuthScreen } from '@/components/auth/auth-screen';
import { BrandButton } from '@/components/auth/brand-button';
import { FormMessage } from '@/components/auth/form-message';
import { TextField } from '@/components/auth/text-field';
import { OTP_LENGTH, friendlyAuthError, validateEmail } from '@/lib/auth-validation';
import { supabase } from '@/lib/supabase';

export default function ForgotPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    const error = validateEmail(email);
    setEmailError(error);
    setFormError(null);
    if (error) return;

    setSubmitting(true);
    try {
      // Supabase doesn't reveal whether the email has an account: this succeeds either way.
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim());
      if (resetError) throw resetError;
      router.push({ pathname: '/verify-code', params: { email: email.trim() } });
    } catch (e) {
      setFormError(friendlyAuthError(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthScreen
      title="Forgot password"
      showIllustration
      subtitle={`Enter your email address to get a ${OTP_LENGTH}-digit verification code.`}>
      <TextField
        label="Email"
        icon="✉️"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="send"
        onSubmitEditing={handleSubmit}
        error={emailError}
      />
      <FormMessage message={formError} />
      <BrandButton label="Send code" onPress={handleSubmit} loading={submitting} />
    </AuthScreen>
  );
}
