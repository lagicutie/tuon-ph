import { router } from 'expo-router';
import { useState } from 'react';

import { AuthScreen } from '@/components/auth/auth-screen';
import { BrandButton } from '@/components/auth/brand-button';
import { FormMessage } from '@/components/auth/form-message';
import { TextField } from '@/components/auth/text-field';
import { friendlyAuthError, validateConfirmPassword, validatePassword } from '@/lib/auth-validation';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth-provider';

export default function NewPasswordScreen() {
  const { session, isRecoveringPassword, setRecoveringPassword, signOut } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Leaving now cancels the reset: sign out the temporary login from the code.
  const cancel = async () => {
    await signOut();
    router.replace('/sign-in');
  };

  if (!session || !isRecoveringPassword) {
    return (
      <AuthScreen title="Create new password" onBack={() => router.replace('/sign-in')}>
        <FormMessage message="Your reset code has expired. Request a new one to continue." />
        <BrandButton label="Get a new code" onPress={() => router.replace('/forgot-password')} />
      </AuthScreen>
    );
  }

  const handleSave = async () => {
    const pError = validatePassword(password);
    const cError = validateConfirmPassword(password, confirm);
    setPasswordError(pError);
    setConfirmError(cError);
    setFormError(null);
    if (pError || cError) return;

    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      // Done: let the root layout take the user to Home.
      setRecoveringPassword(false);
    } catch (e) {
      setFormError(friendlyAuthError(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuthScreen
      title="Create new password"
      showIllustration
      onBack={cancel}
      subtitle="Your new password must be different from previously used passwords.">
      <TextField
        label="New password"
        icon="🔒"
        password
        value={password}
        onChangeText={setPassword}
        autoComplete="new-password"
        textContentType="newPassword"
        error={passwordError}
      />
      <TextField
        label="Confirm password"
        icon="🔒"
        password
        value={confirm}
        onChangeText={setConfirm}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="done"
        onSubmitEditing={handleSave}
        error={confirmError}
      />
      <FormMessage message={formError} />
      <BrandButton label="Save password" onPress={handleSave} loading={saving} />
    </AuthScreen>
  );
}
