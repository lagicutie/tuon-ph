import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AuthScreen } from '@/components/auth/auth-screen';
import { TextLink } from '@/components/auth/auth-text';
import { BrandButton } from '@/components/auth/brand-button';
import { FormMessage } from '@/components/auth/form-message';
import { TextField } from '@/components/auth/text-field';
import { useBrandColors } from '@/hooks/use-brand-colors';
import {
  friendlyAuthError,
  validateConfirmPassword,
  validateEmail,
  validatePassword,
  validateUsername,
} from '@/lib/auth-validation';
import { supabase } from '@/lib/supabase';

type Errors = Partial<Record<'email' | 'username' | 'password' | 'confirm', string | null>>;

export default function SignUpScreen() {
  const colors = useBrandColors();
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmationSentTo, setConfirmationSentTo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    const next: Errors = {
      email: validateEmail(email),
      username: validateUsername(username),
      password: validatePassword(password),
      confirm: validateConfirmPassword(password, confirm),
    };
    setErrors(next);
    setFormError(null);
    if (Object.values(next).some(Boolean)) return;

    setSubmitting(true);
    try {
      const name = username.trim();

      // Tell the user right away if the username is taken. If this check itself fails
      // (e.g. offline), carry on: the database still blocks duplicates.
      const { data: available, error: checkError } = await supabase.rpc('is_username_available', { name });
      if (!checkError && available === false) {
        setErrors((e) => ({ ...e, username: 'That username is taken. Try another one.' }));
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { username: name } },
      });
      if (error) throw error;

      // With "Confirm email" off, Supabase logs the user in and the app switches to Home.
      // With it on, there is no session until they click the link in their email.
      if (!data.session) setConfirmationSentTo(email.trim());
    } catch (error) {
      setFormError(friendlyAuthError(error));
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmationSentTo) {
    return (
      <AuthScreen title="Check your email" showIllustration>
        <FormMessage
          tone="info"
          message={`We sent a confirmation link to ${confirmationSentTo}. Open it, then come back and log in.`}
        />
        <BrandButton label="Go to log in" onPress={() => router.replace('/sign-in')} />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      title="Sign up"
      subtitle="Create an account to save your progress."
      footer={<TextLink label="Already have an account? Log in" onPress={() => router.replace('/sign-in')} />}>
      <TextField
        label="Email"
        icon="✉️"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        error={errors.email}
      />
      <TextField
        label="Username"
        icon="👤"
        value={username}
        onChangeText={setUsername}
        autoComplete="username-new"
        textContentType="username"
        maxLength={20}
        error={errors.username}
      />
      <TextField
        label="Password"
        icon="🔑"
        password
        value={password}
        onChangeText={setPassword}
        autoComplete="new-password"
        textContentType="newPassword"
        error={errors.password}
      />
      <TextField
        label="Confirm password"
        icon="🔒"
        password
        value={confirm}
        onChangeText={setConfirm}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={handleSubmit}
        error={errors.confirm}
      />

      <FormMessage message={formError} />

      <BrandButton label="Create account" onPress={handleSubmit} loading={submitting} />

      <View style={styles.divider}>
        <Text style={[styles.or, { color: colors.textSecondary }]}>or</Text>
      </View>

      {/* Google sign-in needs Google Cloud setup and a development build; planned for later. */}
      <BrandButton label="Continue with Google (coming soon)" variant="outline" disabled />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  divider: { alignItems: 'center' },
  or: { fontSize: 13 },
});
