import { Stack } from 'expo-router';

import { useBrandColors } from '@/hooks/use-brand-colors';

export const unstable_settings = {
  initialRouteName: 'welcome',
};

export default function AuthLayout() {
  const colors = useBrandColors();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Screen name="welcome" />
      <Stack.Screen name="intro" options={{ animation: 'fade' }} />
      <Stack.Screen name="sign-up" />
      <Stack.Screen name="sign-in" />
      <Stack.Screen name="forgot-password" />
      <Stack.Screen name="verify-code" />
      {/* No swipe-back: leaving mid-reset must go through the Back button, which signs out. */}
      <Stack.Screen name="new-password" options={{ gestureEnabled: false }} />
    </Stack>
  );
}
