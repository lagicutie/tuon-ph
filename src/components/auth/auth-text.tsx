import type { PropsWithChildren } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { useBrandColors } from '@/hooks/use-brand-colors';

export function AuthHeading({ children, size = 'large' }: PropsWithChildren<{ size?: 'large' | 'brand' }>) {
  const colors = useBrandColors();
  return (
    <Text
      accessibilityRole="header"
      style={[size === 'brand' ? styles.brand : styles.heading, { color: colors.text }]}>
      {children}
    </Text>
  );
}

export function AuthNote({ children }: PropsWithChildren) {
  const colors = useBrandColors();
  return <Text style={[styles.note, { color: colors.textSecondary }]}>{children}</Text>;
}

type TextLinkProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
};

export function TextLink({ label, onPress, disabled = false }: TextLinkProps) {
  const colors = useBrandColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="link"
      accessibilityState={{ disabled }}
      hitSlop={8}
      style={({ pressed }) => [styles.linkWrap, (pressed || disabled) && styles.dim]}>
      <Text style={[styles.link, { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 26, fontWeight: '800', textAlign: 'center' },
  brand: { fontSize: 34, fontWeight: '800', textAlign: 'center', letterSpacing: 0.5 },
  note: { fontSize: 13, lineHeight: 19, textAlign: 'center' },
  linkWrap: { alignSelf: 'center', paddingVertical: 4 },
  link: { fontSize: 14, fontWeight: '700', textAlign: 'center' },
  dim: { opacity: 0.5 },
});
