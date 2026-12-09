import { StyleSheet, View } from 'react-native';

import { Radius } from '@/constants/theme';
import { useBrandColors } from '@/hooks/use-brand-colors';

/** A thin rounded bar; `value` is 0–1. */
export function ProgressBar({ value }: { value: number }) {
  const colors = useBrandColors();
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <View style={[styles.track, { backgroundColor: colors.border }]}>
      <View style={[styles.fill, { backgroundColor: colors.accent, width: `${pct}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: Radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: Radius.pill },
});
