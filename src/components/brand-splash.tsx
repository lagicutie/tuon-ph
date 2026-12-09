import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';

import { useBrandColors } from '@/hooks/use-brand-colors';
import { useAuth } from '@/providers/auth-provider';

/** Show the splash at least this long so it doesn't flash by. */
const MIN_VISIBLE_MS = 900;

/**
 * Figma "Splash": TUON PH + "Loading your lessons…". Takes over from the phone's
 * native splash and stays until the saved login has been read.
 */
export function BrandSplash() {
  const colors = useBrandColors();
  const { isLoading } = useAuth();
  const [minTimePassed, setMinTimePassed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setMinTimePassed(true), MIN_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, []);

  if (!isLoading && minTimePassed) return null;

  return (
    <Animated.View
      exiting={FadeOut.duration(300)}
      style={[styles.overlay, { backgroundColor: colors.background }]}
      // Hand over from the native splash once this view is on screen.
      onLayout={() => {
        SplashScreen.hideAsync().catch(() => {});
      }}
      accessibilityLabel="Tuon PH is loading your lessons"
      accessibilityRole="progressbar">
      <View style={styles.center}>
        <Text style={[styles.brand, { color: colors.text }]}>TUON PH</Text>
        <Text style={[styles.loading, { color: colors.textSecondary }]}>Loading your lessons…</Text>
        <ActivityIndicator color={colors.accent} style={styles.spinner} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  center: { alignItems: 'center', gap: 8 },
  brand: { fontSize: 34, fontWeight: '800', letterSpacing: 0.5 },
  loading: { fontSize: 14 },
  spinner: { marginTop: 16 },
});
