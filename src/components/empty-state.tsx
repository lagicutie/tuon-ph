import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useBrandColors } from '@/hooks/use-brand-colors';

type EmptyStateProps = {
  emoji: string;
  title: string;
  message: string;
  /** Optional button or link under the message. */
  action?: ReactNode;
};

/** Cloud-blue card for screens with nothing to show yet. */
export function EmptyState({ emoji, title, message, action }: EmptyStateProps) {
  const colors = useBrandColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.field }]}>
      <View style={[styles.circle, { borderColor: colors.accent, backgroundColor: colors.background }]}>
        <Text style={styles.emoji} accessibilityElementsHidden importantForAccessibility="no">
          {emoji}
        </Text>
      </View>
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.card,
    padding: Spacing.four,
    alignItems: 'center',
    gap: Spacing.two,
  },
  circle: {
    width: 88,
    height: 88,
    borderRadius: Radius.pill,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.two,
  },
  emoji: { fontSize: 38 },
  title: { fontSize: 17, fontWeight: '800', textAlign: 'center' },
  message: { fontSize: 14, lineHeight: 20, textAlign: 'center' },
  action: { alignSelf: 'stretch', marginTop: Spacing.two },
});
