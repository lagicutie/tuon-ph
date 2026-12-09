import { router } from 'expo-router';
import type { PropsWithChildren, ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';
import { useBrandColors } from '@/hooks/use-brand-colors';

type AuthScreenProps = PropsWithChildren<{
  /** Small title in the top bar, like the Figma screens. */
  title?: string;
  subtitle?: string;
  /** Show the ‹ back button (default true). */
  showBack?: boolean;
  onBack?: () => void;
  /** Show the round illustration placeholder from the prototype. */
  showIllustration?: boolean;
  footer?: ReactNode;
  /** Extra space at the bottom, e.g. to clear the floating tab bar. */
  bottomInset?: number;
}>;

/** Shared layout for the sign up / sign in screens: safe area, keyboard handling, centered column. */
export function AuthScreen({
  title,
  subtitle,
  showBack = true,
  onBack,
  showIllustration = false,
  footer,
  bottomInset = 0,
  children,
}: AuthScreenProps) {
  const colors = useBrandColors();
  const handleBack = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/welcome')));

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.scrollContent, bottomInset > 0 && { paddingBottom: bottomInset }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.column}>
            <View style={styles.topBar}>
              {showBack ? (
                <Pressable
                  onPress={handleBack}
                  accessibilityRole="button"
                  accessibilityLabel="Back"
                  hitSlop={12}
                  style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
                  <Text style={[styles.backIcon, { color: colors.text }]}>‹</Text>
                </Pressable>
              ) : (
                <View style={styles.backButton} />
              )}
              {title ? (
                <Text style={[styles.topTitle, { color: colors.text }]} accessibilityRole="header">
                  {title}
                </Text>
              ) : null}
              <View style={styles.backButton} />
            </View>

            {showIllustration ? (
              <View style={[styles.illustration, { borderColor: colors.accent, backgroundColor: colors.field }]} />
            ) : null}

            {subtitle ? <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text> : null}

            <View style={styles.body}>{children}</View>

            {footer ? <View style={styles.footer}>{footer}</View> : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.five,
  },
  column: {
    width: '100%',
    // Phone first; on tablet and web keep the form a comfortable width.
    maxWidth: 420,
    flexGrow: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    marginBottom: Spacing.two,
  },
  backButton: { width: 40, height: 40, justifyContent: 'center' },
  backIcon: { fontSize: 32, lineHeight: 36, fontWeight: '600' },
  topTitle: { fontSize: 17, fontWeight: '700', textAlign: 'center', flex: 1 },
  pressed: { opacity: 0.6 },
  illustration: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    alignSelf: 'center',
    marginTop: Spacing.three,
    marginBottom: Spacing.four,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: Spacing.four,
  },
  body: { gap: Spacing.three },
  footer: { marginTop: Spacing.four, alignItems: 'center', gap: Spacing.two },
});

