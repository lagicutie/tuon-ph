import { router } from 'expo-router';
import { useState } from 'react';

import { AuthScreen } from '@/components/auth/auth-screen';
import { AuthHeading, TextLink } from '@/components/auth/auth-text';
import { BrandButton } from '@/components/auth/brand-button';
import { FormMessage } from '@/components/auth/form-message';
import { TextField } from '@/components/auth/text-field';
import { friendlyAuthError, validateEmail } from '@/lib/auth-validation';
import { supabase } from '@/lib/supabase';

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    const eError = validateEmail(email);
    const pError = password ? null : 'Enter your password.';
    setEmailError(eError);
    setPasswordError(pError);
    setFormError(null);
    if (eError || pError) return;

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      // On success the root layout sees the new session and opens Home.
    } catch (error) {
      setFormError(friendlyAuthError(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthScreen
      title="TUON PH"
      showIllustration
      footer={<TextLink label="New here? Create an account" onPress={() => router.replace('/sign-up')} />}>
      <AuthHeading>Hello again!</AuthHeading>

      <TextField
        label="Email"
        icon="✉️"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        error={emailError}
      />
      <TextField
        label="Password"
        icon="🔑"
        password
        value={password}
        onChangeText={setPassword}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={handleSubmit}
        error={passwordError}
      />

      <FormMessage message={formError} />

      <BrandButton label="Log in" onPress={handleSubmit} loading={submitting} />
      <TextLink
        label="Forgot password? Click here"
        onPress={() => router.push({ pathname: '/forgot-password', params: { email: email.trim() } })}
      />
    </AuthScreen>
  );
}
