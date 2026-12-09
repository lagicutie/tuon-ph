import { StyleSheet, Text, View } from 'react-native';

import { Radius } from '@/constants/theme';
import { useBrandColors } from '@/hooks/use-brand-colors';

type FormMessageProps = {
  message: string | null;
  tone?: 'error' | 'info';
};

/** Box for a whole-form error (e.g. "Wrong email or password") or an info note. */
export function FormMessage({ message, tone = 'error' }: FormMessageProps) {
  const colors = useBrandColors();
  if (!message) return null;
  const color = tone === 'error' ? colors.error : colors.text;

  return (
    <View
      style={[styles.box, { borderColor: color, backgroundColor: colors.field }]}
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion="polite">
      <Text style={[styles.text, { color }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: Radius.field, padding: 12 },
  text: { fontSize: 14, lineHeight: 20, textAlign: 'center' },
});
