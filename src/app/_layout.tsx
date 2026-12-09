import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';

import { BrandSplash } from '@/components/brand-splash';
import { BrandColors } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/providers/auth-provider';

SplashScreen.preventAutoHideAsync();

/** Navigation colors (screen backgrounds, headers) in the Tuon PH palette. */
function navigationTheme(scheme: 'light' | 'dark'): Theme {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const c = BrandColors[scheme];
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: c.primary,
      background: c.background,
      card: c.background,
      text: c.text,
      border: c.border,
    },
  };
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={navigationTheme(colorScheme === 'dark' ? 'dark' : 'light')}>
      <AuthProvider>
        <RootNavigator />
        <BrandSplash />
      </AuthProvider>
    </ThemeProvider>
  );
}

/** Logged-out users only reach (auth) screens; logged-in users only reach (app) screens. */
function RootNavigator() {
  const { session, isLoading, isRecoveringPassword } = useAuth();

  // The splash overlay covers the screen while the saved login is read.
  if (isLoading) return null;

  const isSignedIn = !!session && !isRecoveringPassword;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={isSignedIn}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}
