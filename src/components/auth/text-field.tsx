import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { Radius } from '@/constants/theme';
import { useBrandColors } from '@/hooks/use-brand-colors';

type TextFieldProps = Omit<TextInputProps, 'style'> & {
  /** Read aloud by screen readers; the visible hint is the placeholder, as in the Figma inputs. */
  label: string;
  icon?: string;
  error?: string | null;
  /** Adds a Show/Hide toggle and hides the text. */
  password?: boolean;
};

export function TextField({ label, icon, error, password = false, ...inputProps }: TextFieldProps) {
  const colors = useBrandColors();
  const [hidden, setHidden] = useState(true);

  return (
    <View>
      <View
        style={[
          styles.field,
          { backgroundColor: colors.field, borderColor: error ? colors.error : 'transparent' },
        ]}>
        {icon ? (
          <Text style={styles.icon} accessibilityElementsHidden importantForAccessibility="no">
            {icon}
          </Text>
        ) : null}
        <TextInput
          accessibilityLabel={label}
          placeholder={label}
          placeholderTextColor={colors.textSecondary}
          secureTextEntry={password && hidden}
          autoCapitalize="none"
          autoCorrect={false}
          style={[styles.input, { color: colors.text }]}
          {...inputProps}
        />
        {password ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            hitSlop={8}>
            <Text style={[styles.toggle, { color: colors.textSecondary }]}>{hidden ? 'Show' : 'Hide'}</Text>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text style={[styles.error, { color: colors.error }]} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    borderRadius: Radius.field,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    gap: 10,
  },
  icon: { fontSize: 15 },
  input: { flex: 1, fontSize: 15, paddingVertical: 12 },
  toggle: { fontSize: 13, fontWeight: '700' },
  error: { fontSize: 13, marginTop: 6, marginLeft: 4 },
});
