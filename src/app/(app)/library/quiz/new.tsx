import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_BAR_HEIGHT } from '@/components/app-tabs';
import { AuthScreen } from '@/components/auth/auth-screen';
import { AuthNote } from '@/components/auth/auth-text';
import { BrandButton } from '@/components/auth/brand-button';
import { FormMessage } from '@/components/auth/form-message';
import { Chip } from '@/components/chip';
import { Spacing } from '@/constants/theme';
import { useBrandColors } from '@/hooks/use-brand-colors';
import { friendlyFileError } from '@/lib/files';
import {
  DEFAULT_QUIZ_SETTINGS,
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  EXPLANATION_LANGUAGES,
  ITEM_COUNTS,
  LANGUAGE_LABELS,
  QUESTION_TYPE_LABELS,
  QUESTION_TYPES,
  toggleQuestionType,
  type QuizSettings,
} from '@/lib/quiz';
import { generateQuiz } from '@/lib/quiz-api';

/** Create quiz: choose question types, number of items, difficulty and explanation language, then generate. */
export default function NewQuizScreen() {
  const colors = useBrandColors();
  const insets = useSafeAreaInsets();
  const { fileId, fileName } = useLocalSearchParams<{ fileId: string; fileName?: string }>();

  const [settings, setSettings] = useState<QuizSettings>(DEFAULT_QUIZ_SETTINGS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = async () => {
    if (!fileId) return;
    setBusy(true);
    setError(null);
    try {
      const quizId = await generateQuiz(fileId, settings);
      // Replace this screen, so Back from the quiz returns to the Library.
      router.replace({ pathname: '/library/quiz/[id]', params: { id: quizId } });
    } catch (e) {
      setError(friendlyFileError(e));
      setBusy(false);
    }
  };

  return (
    <AuthScreen
      title="Create quiz"
      subtitle={fileName ? `From “${fileName}”` : undefined}
      onBack={() => (busy ? undefined : router.back())}
      bottomInset={TAB_BAR_HEIGHT + Math.max(insets.bottom, Spacing.two) + Spacing.four}>
      {!fileId ? <FormMessage message="Open this from a file in your Library." /> : null}

      <Text style={[styles.sectionTitle, { color: colors.text }]} accessibilityRole="header">
        Question types
      </Text>
      <View style={styles.chips}>
        {QUESTION_TYPES.map((type) => (
          <Chip
            key={type}
            label={QUESTION_TYPE_LABELS[type]}
            selected={settings.types.includes(type)}
            onPress={busy ? undefined : () => setSettings((s) => ({ ...s, types: toggleQuestionType(s.types, type) }))}
          />
        ))}
      </View>

      <Text style={[styles.sectionTitle, { color: colors.text }]} accessibilityRole="header">
        Number of items
      </Text>
      <View style={styles.chips}>
        {ITEM_COUNTS.map((count) => (
          <Chip
            key={count}
            label={`${count} items`}
            selected={settings.count === count}
            onPress={busy ? undefined : () => setSettings((s) => ({ ...s, count }))}
          />
        ))}
      </View>

      <Text style={[styles.sectionTitle, { color: colors.text }]} accessibilityRole="header">
        Difficulty
      </Text>
      <View style={styles.chips}>
        {DIFFICULTIES.map((difficulty) => (
          <Chip
            key={difficulty}
            label={DIFFICULTY_LABELS[difficulty]}
            selected={settings.difficulty === difficulty}
            onPress={busy ? undefined : () => setSettings((s) => ({ ...s, difficulty }))}
          />
        ))}
      </View>

      <Text style={[styles.sectionTitle, { color: colors.text }]} accessibilityRole="header">
        Explanation language
      </Text>
      <View style={styles.chips}>
        {EXPLANATION_LANGUAGES.map((language) => (
          <Chip
            key={language}
            label={language === 'hiligaynon' ? 'Hiligaynon (beta)' : LANGUAGE_LABELS[language]}
            selected={(settings.language ?? 'en') === language}
            onPress={busy ? undefined : () => setSettings((s) => ({ ...s, language }))}
          />
        ))}
      </View>
      <Text style={[styles.hint, { color: colors.textSecondary }]}>
        {settings.language === 'hiligaynon'
          ? 'Hiligaynon is in beta: explanations may not be perfect yet. Questions and answers stay in your file’s language.'
          : 'Questions and answers stay in your file’s language; only the explanations change.'}
      </Text>

      <FormMessage message={error} />
      {busy ? (
        <Text style={[styles.stage, { color: colors.textSecondary }]} accessibilityLiveRegion="polite">
          Making your quiz… this takes a few seconds.
        </Text>
      ) : null}
      <BrandButton label={error ? 'Try again' : 'Generate quiz'} onPress={generate} loading={busy} disabled={!fileId} />
      <AuthNote>📖 Questions come only from your file, and each one shows the page it came from.</AuthNote>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 15, fontWeight: '800', marginTop: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  stage: { fontSize: 14, textAlign: 'center' },
  hint: { fontSize: 13, lineHeight: 18 },
});
