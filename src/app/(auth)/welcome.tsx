import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AuthScreen } from '@/components/auth/auth-screen';
import { AuthHeading, AuthNote } from '@/components/auth/auth-text';
import { BrandButton } from '@/components/auth/brand-button';
import { FormMessage } from '@/components/auth/form-message';
import { Spacing } from '@/constants/theme';
import { useBrandColors } from '@/hooks/use-brand-colors';
import { hasSeenIntro } from '@/lib/onboarding';
import { useAuth } from '@/providers/auth-provider';

export default function WelcomeScreen() {
  const colors = useBrandColors();
  const { isConfigured } = useAuth();
  // Read once: after the intro, Welcome must not send the user back to it.
  const [showIntro] = useState(() => !hasSeenIntro());

  // First launch on this device: show the intro slides first.
  if (showIntro) return <Redirect href="/intro" />;

  return (
    <AuthScreen showBack={false}>
      <View style={styles.hero}>
        {/* Placeholder for the mascot/illustration in the Figma "Welcome" frame. */}
        <View style={[styles.logo, { borderColor: colors.accent, backgroundColor: colors.field }]} />
        <AuthHeading size="brand">TUON PH</AuthHeading>
        <AuthNote>Learn at your own pace with your own files.</AuthNote>
      </View>

      {!isConfigured ? (
        <FormMessage
          tone="info"
          message="Demo setup: Supabase isn't connected yet, so sign up and log in won't work. Add the publishable key to .env.local."
        />
      ) : null}

      <BrandButton label="Get started" onPress={() => router.push('/sign-up')} />
      <BrandButton label="Log in" variant="outline" onPress={() => router.push('/sign-in')} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.six,
    marginBottom: Spacing.four,
  },
  logo: {
    width: 110,
    height: 110,
    borderRadius: 28,
    borderWidth: 3,
    marginBottom: Spacing.three,
  },
});
