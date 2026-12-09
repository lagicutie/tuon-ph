import { Stack } from 'expo-router';

import { useBrandColors } from '@/hooks/use-brand-colors';

/** Library tab: the file list, plus "Add learning files" on top of it. */
export default function LibraryLayout() {
  const colors = useBrandColors();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="add" />
      <Stack.Screen name="quiz/new" />
      <Stack.Screen name="quiz/[id]" />
      <Stack.Screen name="quiz/play/[id]" />
    </Stack>
  );
}
