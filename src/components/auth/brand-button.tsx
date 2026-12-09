import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { Radius } from '@/constants/theme';
import { useBrandColors } from '@/hooks/use-brand-colors';

type BrandButtonProps = {
  label: string;
  onPress?: () => void;
  /** primary = filled navy pill, outline = white pill with a blue border (Figma "Label" buttons). */
  variant?: 'primary' | 'outline';
  loading?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
};

export function BrandButton({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  accessibilityHint,
}: BrandButtonProps) {
  const colors = useBrandColors();
  const isDisabled = disabled || loading;
  const isPrimary = variant === 'primary';

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        isPrimary
          ? { backgroundColor: colors.primary }
          : { backgroundColor: colors.background, borderColor: colors.accent, borderWidth: 1.5 },
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
      ]}>
      {loading ? (
        <ActivityIndicator color={isPrimary ? colors.onPrimary : colors.text} />
      ) : (
        <Text style={[styles.label, { color: isPrimary ? colors.onPrimary : colors.text }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  label: { fontSize: 15, fontWeight: '700' },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
});
