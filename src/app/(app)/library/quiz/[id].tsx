import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_BAR_HEIGHT } from '@/components/app-tabs';
import { AuthScreen } from '@/components/auth/auth-screen';
import { BrandButton } from '@/components/auth/brand-button';
import { FormMessage } from '@/components/auth/form-message';
import { Chip } from '@/components/chip';
import { Radius, Spacing } from '@/constants/theme';
import { useBrandColors } from '@/hooks/use-brand-colors';
import { friendlyFileError } from '@/lib/files';
import { QUESTION_TYPE_LABELS, quizSummaryText, type Quiz, type QuizItem } from '@/lib/quiz';
import { generateQuiz, getQuiz } from '@/lib/quiz-api';

/** A saved quiz: its questions, each citing the page it came from. Opens without calling the AI. */
export default function QuizScreen() {
  const colors = useBrandColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [quiz, setQuiz] = useState<Quiz | null | undefined>(undefined); // undefined = loading
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [showAnswers, setShowAnswers] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [regenError, setRegenError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getQuiz(id)
      .then((data) => active && setQuiz(data))
      .catch((e) => active && setLoadError(friendlyFileError(e)));
    return () => {
      active = false;
    };
  }, [id, attempt]);

  const regenerate = async () => {
    if (!quiz?.file) return;
    setConfirming(false);
    setRegenerating(true);
    setRegenError(null);
    try {
      const newId = await generateQuiz(quiz.file.id, quiz.settings, quiz.id);
      router.replace({ pathname: '/library/quiz/[id]', params: { id: newId } });
    } catch (e) {
      setRegenError(friendlyFileError(e));
      setRegenerating(false);
    }
  };

  let body: ReactNode;
  if (loadError) {
    body = (
      <>
        <FormMessage message={loadError} />
        <BrandButton
          label="Try again"
          variant="outline"
          onPress={() => {
            setLoadError(null);
            setAttempt((n) => n + 1);
          }}
        />
      </>
    );
  } else if (quiz === undefined) {
    body = <ActivityIndicator color={colors.accent} style={styles.loading} accessibilityLabel="Loading the quiz" />;
  } else if (quiz === null) {
    body = (
      <>
        <FormMessage message="This quiz was replaced or deleted." />
        <BrandButton label="Back to Library" variant="outline" onPress={() => router.back()} />
      </>
    );
  } else {
    body = (
      <>
        <Text style={[styles.summary, { color: colors.textSecondary }]}>{quizSummaryText(quiz)}</Text>

        {quiz.replaced_by ? (
          <>
            <FormMessage tone="info" message="You made a newer set of questions for this file. Your scores on this set are still saved." />
            <BrandButton
              label="Open the newer quiz"
              variant="outline"
              onPress={() => router.replace({ pathname: '/library/quiz/[id]', params: { id: quiz.replaced_by! } })}
            />
          </>
        ) : null}

        <BrandButton
          label="Start quiz"
          onPress={() => router.push({ pathname: '/library/quiz/play/[id]', params: { id: quiz.id } })}
          disabled={regenerating}
        />

        <View style={styles.toolbar}>
          <Chip
            label="Preview answers"
            selected={showAnswers}
            onPress={() => setShowAnswers((v) => !v)}
            accessibilityHint="Shows the correct answer and explanation under each question"
          />
        </View>

        {quiz.items.map((item, i) => (
          <QuestionCard key={item.id} item={item} number={i + 1} showAnswer={showAnswers} />
        ))}

        <FormMessage message={regenError} />
        {regenerating ? (
          <Text style={[styles.note, { color: colors.textSecondary }]} accessibilityLiveRegion="polite">
            Making a new set of questions…
          </Text>
        ) : null}
        {confirming ? (
          <View style={[styles.confirm, { backgroundColor: colors.field }]}>
            <Text style={[styles.confirmText, { color: colors.text }]}>
              Make a new set of questions? This set leaves your Library, but your past scores are kept.
            </Text>
            <BrandButton label="Yes, make a new set" onPress={regenerate} />
            <BrandButton label="Cancel" variant="outline" onPress={() => setConfirming(false)} />
          </View>
        ) : (
          <BrandButton
            label="Regenerate"
            variant="outline"
            onPress={() => setConfirming(true)}
            loading={regenerating}
            disabled={!quiz.file || !!quiz.replaced_by}
          />
        )}
      </>
    );
  }

  return (
    <AuthScreen
      title="Quiz"
      subtitle={quiz?.file ? `From “${quiz.file.name}”` : undefined}
      onBack={() => (regenerating ? undefined : router.back())}
      bottomInset={TAB_BAR_HEIGHT + Math.max(insets.bottom, Spacing.two) + Spacing.four}>
      {body}
    </AuthScreen>
  );
}

function QuestionCard({ item, number, showAnswer }: { item: QuizItem; number: number; showAnswer: boolean }) {
  const colors = useBrandColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.field }]}>
      <Text style={[styles.meta, { color: colors.textSecondary }]}>
        {number}. {QUESTION_TYPE_LABELS[item.type]} · Page {item.source_page}
      </Text>
      <Text style={[styles.prompt, { color: colors.text }]}>{item.prompt}</Text>

      {item.type === 'multiple_choice' || item.type === 'true_false' ? (
        <View style={styles.choices}>
          {item.choices.map((choice, i) => {
            const correct = showAnswer && choice === item.answer;
            return (
              <Text
                key={choice}
                style={[
                  styles.choice,
                  { color: colors.text, borderColor: correct ? colors.accent : colors.border },
                  correct && { backgroundColor: colors.accent, color: '#10202f' },
                ]}>
                {item.type === 'multiple_choice' ? `${String.fromCharCode(65 + i)}. ` : ''}
                {choice}
                {correct ? '  ✓' : ''}
              </Text>
            );
          })}
        </View>
      ) : null}

      {showAnswer ? (
        <View style={[styles.answerBox, { backgroundColor: colors.background }]}>
          <Text style={[styles.answer, { color: colors.text }]}>
            Answer: {item.answer}
            {item.accepted_answers.length ? ` (also: ${item.accepted_answers.join(', ')})` : ''}
          </Text>
          <Text style={[styles.explanation, { color: colors.textSecondary }]}>{item.explanation}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: Spacing.five },
  summary: { fontSize: 14, textAlign: 'center' },
  toolbar: { flexDirection: 'row', justifyContent: 'flex-end' },
  card: { borderRadius: Radius.card, padding: Spacing.three, gap: Spacing.two },
  meta: { fontSize: 12, fontWeight: '700' },
  prompt: { fontSize: 15, fontWeight: '700', lineHeight: 21 },
  choices: { gap: 6 },
  choice: {
    fontSize: 14,
    borderWidth: 1.5,
    borderRadius: Radius.field,
    paddingHorizontal: Spacing.three,
    paddingVertical: 8,
    overflow: 'hidden',
  },
  answerBox: { borderRadius: Radius.field, padding: Spacing.three, gap: 4 },
  answer: { fontSize: 14, fontWeight: '800' },
  explanation: { fontSize: 13, lineHeight: 18 },
  note: { fontSize: 13, textAlign: 'center' },
  confirm: { borderRadius: Radius.card, padding: Spacing.three, gap: Spacing.two },
  confirmText: { fontSize: 14, fontWeight: '600', textAlign: 'center' },
});
