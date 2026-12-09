import { Pressable, StyleSheet, Text } from 'react-native';

import { Radius } from '@/constants/theme';
import { useBrandColors } from '@/hooks/use-brand-colors';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** Dashed outline, for "+ New subject"-style actions. */
  dashed?: boolean;
  accessibilityHint?: string;
};

/** Pill-shaped choice, used for subjects and labels. */
export function Chip({ label, selected = false, onPress, dashed = false, accessibilityHint }: ChipProps) {
  const colors = useBrandColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={onPress ? { selected } : undefined}
      accessibilityHint={accessibilityHint}
      hitSlop={4}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.accent : colors.field,
          borderColor: selected ? colors.accent : dashed ? colors.textSecondary : colors.border,
          borderStyle: dashed ? 'dashed' : 'solid',
        },
        pressed && styles.pressed,
      ]}>
      <Text style={[styles.label, { color: selected ? '#10202f' : colors.text }]} numberOfLines={1}>
        {selected ? `✓ ${label}` : label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    justifyContent: 'center',
  },
  label: { fontSize: 13, fontWeight: '700' },
  pressed: { opacity: 0.7 },
});
