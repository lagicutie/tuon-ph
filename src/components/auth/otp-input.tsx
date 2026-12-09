import { useRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { OTP_LENGTH, sanitizeOtp } from '@/lib/auth-validation';
import { useBrandColors } from '@/hooks/use-brand-colors';

type OtpInputProps = {
  value: string;
  onChange: (code: string) => void;
  hasError?: boolean;
};

/**
 * Row of digit boxes (Figma "Verify your email"). One hidden input does the typing,
 * so pasting a whole code and the phone's SMS/email autofill both work.
 */
export function OtpInput({ value, onChange, hasError = false }: OtpInputProps) {
  const colors = useBrandColors();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const digits = Array.from({ length: OTP_LENGTH }, (_, i) => value[i] ?? '');
  const activeIndex = Math.min(value.length, OTP_LENGTH - 1);

  return (
    <Pressable onPress={() => inputRef.current?.focus()} accessible={false}>
      <View style={styles.row}>
        {digits.map((digit, i) => (
          <View
            key={i}
            style={[
              styles.box,
              {
                backgroundColor: colors.field,
                borderColor: hasError ? colors.error : i === activeIndex ? colors.accent : colors.border,
              },
            ]}>
            <Text style={[styles.digit, { color: colors.text }]}>{digit}</Text>
          </View>
        ))}
      </View>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(text) => onChange(sanitizeOtp(text))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={OTP_LENGTH}
        autoFocus
        accessibilityLabel={`${OTP_LENGTH}-digit code`}
        style={styles.hiddenInput}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  box: {
    width: 46,
    height: 54,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digit: { fontSize: 22, fontWeight: '800' },
  // Kept on screen (but invisible) so it can receive focus on every platform.
  hiddenInput: { position: 'absolute', width: '100%', height: '100%', opacity: 0 },
});
