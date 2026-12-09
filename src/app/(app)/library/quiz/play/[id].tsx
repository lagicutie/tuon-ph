import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_BAR_HEIGHT } from '@/components/app-tabs';
import { AuthScreen } from '@/components/auth/auth-screen';
import { BrandButton } from '@/components/auth/brand-button';
import { FormMessage } from '@/components/auth/form-message';
import { TextField } from '@/components/auth/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { useBrandColors } from '@/hooks/use-brand-colors';
import { friendlyFileError } from '@/lib/files';
import {
  isCorrect,
  missedItems,
  QUESTION_TYPE_LABELS,
  type CheckedAnswer,
  type Quiz,
  type QuizItem,
} from '@/lib/quiz';
import { getQuiz, submitQuizAttempt } from '@/lib/quiz-api';
import { BADGES, type AttemptReward } from '@/lib/rewards';

type Round = { items: QuizItem[]; isRetry: boolean };
type Result = { score: number; total: number; answers: CheckedAnswer[]; saved: boolean; reward: AttemptReward | null };

/** Take a quiz: one question per screen, feedback after each answer, then Results. */
export default function PlayQuizScreen() {
  const colors = useBrandColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [quiz, setQuiz] = useState<Quiz | null | undefined>(undefined); // undefined = loading
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const [round, setRound] = useState<Round | null>(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<CheckedAnswer[]>([]);
  const [typed, setTyped] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [saving, setSaving] = useState(false);
  // Set at once (unlike state), so a fast double tap on "See results" can't save the round twice (issue #10).
  const savingRef = useRef(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // "Leave quiz?" while a round is in progress (not on the Results screen).
  const inProgress = round !== null && result === null && answers.length > 0;
  const pendingLeave = useRef<(() => void) | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const disablePrevention = usePreventRemove(inProgress, ({ repeat }) => {
    pendingLeave.current = repeat;
    setConfirmLeave(true);
  });

  useEffect(() => {
    let active = true;
    getQuiz(id)
      .then((data) => {
        if (!active) return;
        setQuiz(data);
        if (data?.items.length) setRound({ items: data.items, isRetry: false });
      })
      .catch((e) => active && setLoadError(friendlyFileError(e)));
    return () => {
      active = false;
    };
  }, [id, attempt]);

  const item = round?.items[index];
  const current = item ? answers.find((a) => a.item_id === item.id) : undefined;

  const answer = (given: string) => {
    if (!item || current || !given.trim()) return;
    setAnswers((list) => [...list, { item_id: item.id, given: given.trim(), correct: isCorrect(item, given) }]);
  };

  const finish = async (roundToSave: Round, roundAnswers: CheckedAnswer[]) => {
    if (!quiz || savingRef.current) return;
    savingRef.current = true;
    const local = roundAnswers.filter((a) => a.correct).length;
    setSaving(true);
    setSaveError(null);
    try {
      const saved = await submitQuizAttempt(
        quiz.id,
        roundAnswers.map(({ item_id, given }) => ({ item_id, given })),
        roundToSave.isRetry,
      );
      // The server's check is the official score.
      setResult({ score: saved.score, total: saved.total, answers: saved.answers, saved: true, reward: saved.reward });
    } catch (e) {
      setSaveError(friendlyFileError(e));
      setResult({ score: local, total: roundToSave.items.length, answers: roundAnswers, saved: false, reward: null });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const next = () => {
    if (!round || savingRef.current) return;
    setTyped('');
    if (index + 1 < round.items.length) setIndex(index + 1);
    else finish(round, answers);
  };

  const startRound = (newRound: Round) => {
    setRound(newRound);
    setIndex(0);
    setAnswers([]);
    setTyped('');
    setResult(null);
    setSaveError(null);
  };

  const leave = () => {
    setConfirmLeave(false);
    disablePrevention();
    const go = pendingLeave.current;
    pendingLeave.current = null;
    if (go) go();
    else router.back();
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
  } else if (!quiz || !round) {
    body = (
      <>
        <FormMessage message="This quiz was replaced or deleted." />
        <BrandButton label="Back to Library" variant="outline" onPress={() => router.navigate('/library')} />
      </>
    );
  } else if (result) {
    body = (
      <Results
        result={result}
        round={round}
        saveError={saveError}
        saving={saving}
        onSaveAgain={() => finish(round, answers)}
        onRetryMissed={() => startRound({ items: missedItems(round.items, result.answers), isRetry: true })}
      />
    );
  } else if (item) {
    const progress = (index + (current ? 1 : 0)) / round.items.length;
    body = (
      <>
        <View accessible accessibilityLabel={`Question ${index + 1} of ${round.items.length}`} style={styles.progressWrap}>
          <View style={styles.progressText}>
            <Text style={[styles.progressLabel, { color: colors.textSecondary }]}>
              {round.isRetry ? 'Missed items · ' : ''}
              {QUESTION_TYPE_LABELS[item.type]}
            </Text>
            <Text style={[styles.progressLabel, { color: colors.text }]}>
              {index + 1}/{round.items.length}
            </Text>
          </View>
          <View style={[styles.track, { backgroundColor: colors.field }]}>
            <View style={[styles.fill, { backgroundColor: colors.accent, width: `${Math.round(progress * 100)}%` }]} />
          </View>
        </View>

        <Text style={[styles.prompt, { color: colors.text }]} accessibilityRole="header">
          {item.prompt}
        </Text>

        {item.type === 'multiple_choice' || item.type === 'true_false' ? (
          <View style={item.type === 'true_false' ? styles.tfRow : styles.choices}>
            {item.choices.map((choice, i) => (
              <ChoiceButton
                key={choice}
                label={item.type === 'multiple_choice' ? `${String.fromCharCode(65 + i)}. ${choice}` : choice}
                state={
                  !current
                    ? 'idle'
                    : choice === item.answer
                      ? 'correct'
                      : current.given === choice
                        ? 'wrong'
                        : 'dimmed'
                }
                wide={item.type === 'true_false'}
                onPress={() => answer(choice)}
              />
            ))}
          </View>
        ) : (
          <>
            <TextField
              label="Type your answer"
              icon="✏️"
              value={current ? current.given : typed}
              onChangeText={setTyped}
              editable={!current}
              returnKeyType="done"
              onSubmitEditing={() => answer(typed)}
              maxLength={200}
            />
            {!current ? <BrandButton label="Check answer" onPress={() => answer(typed)} disabled={!typed.trim()} /> : null}
          </>
        )}

        {current ? (
          <>
            <Feedback item={item} answer={current} />
            <BrandButton
              label={index + 1 < round.items.length ? 'Next question' : 'See results'}
              onPress={next}
              loading={saving}
            />
          </>
        ) : null}
      </>
    );
  }

  return (
    <>
      <AuthScreen
        title={result ? 'Results' : 'Quiz'}
        subtitle={quiz?.file && !result ? `From “${quiz.file.name}”` : undefined}
        onBack={() => router.back()}
        bottomInset={TAB_BAR_HEIGHT + Math.max(insets.bottom, Spacing.two) + Spacing.four}>
        {body}
      </AuthScreen>

      <Modal visible={confirmLeave} transparent animationType="fade" onRequestClose={() => setConfirmLeave(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.dialog, { backgroundColor: colors.background }]} accessibilityViewIsModal>
            <Text style={[styles.dialogTitle, { color: colors.text }]} accessibilityRole="header">
              Leave quiz?
            </Text>
            <Text style={[styles.dialogText, { color: colors.textSecondary }]}>
              Your progress in this attempt will be lost.
            </Text>
            <BrandButton label="Keep answering" onPress={() => setConfirmLeave(false)} />
            <BrandButton label="Leave" variant="outline" onPress={leave} />
          </View>
        </View>
      </Modal>
    </>
  );
}

type ChoiceState = 'idle' | 'correct' | 'wrong' | 'dimmed';

function ChoiceButton({
  label,
  state,
  wide,
  onPress,
}: {
  label: string;
  state: ChoiceState;
  wide: boolean;
  onPress: () => void;
}) {
  const colors = useBrandColors();
  const borderColor = state === 'correct' ? colors.accent : state === 'wrong' ? colors.error : colors.border;
  const backgroundColor = state === 'correct' ? colors.accent : colors.field;
  const mark = state === 'correct' ? ' ✓' : state === 'wrong' ? ' ✗' : '';
  return (
    <Pressable
      onPress={onPress}
      disabled={state !== 'idle'}
      accessibilityRole="button"
      accessibilityLabel={`${label}${state === 'correct' ? ', correct answer' : state === 'wrong' ? ', your answer, wrong' : ''}`}
      style={({ pressed }) => [
        styles.choice,
        wide && styles.choiceWide,
        { borderColor, backgroundColor },
        state === 'dimmed' && styles.dimmed,
        pressed && styles.pressed,
      ]}>
      <Text style={[styles.choiceText, { color: state === 'correct' ? '#10202f' : colors.text }]}>
        {label}
        {mark}
      </Text>
    </Pressable>
  );
}

function Feedback({ item, answer }: { item: QuizItem; answer: CheckedAnswer }) {
  const colors = useBrandColors();
  return (
    <View
      style={[styles.feedback, { backgroundColor: colors.field, borderColor: answer.correct ? colors.accent : colors.error }]}
      accessibilityLiveRegion="polite">
      <Text style={[styles.feedbackTitle, { color: answer.correct ? colors.text : colors.error }]}>
        {answer.correct ? '✅ Correct!' : '❌ Not quite'}
      </Text>
      {!answer.correct ? (
        <Text style={[styles.feedbackAnswer, { color: colors.text }]}>Answer: {item.answer}</Text>
      ) : null}
      <Text style={[styles.feedbackText, { color: colors.text }]}>{item.explanation}</Text>
      <Text style={[styles.page, { color: colors.textSecondary }]}>📖 From page {item.source_page}</Text>
    </View>
  );
}

function Results({
  result,
  round,
  saveError,
  saving,
  onSaveAgain,
  onRetryMissed,
}: {
  result: Result;
  round: Round;
  saveError: string | null;
  saving: boolean;
  onSaveAgain: () => void;
  onRetryMissed: () => void;
}) {
  const colors = useBrandColors();
  const missed = missedItems(round.items, result.answers);
  const perfect = missed.length === 0;
  const givenFor = (itemId: number) => result.answers.find((a) => a.item_id === itemId)?.given ?? '';

  return (
    <>
      <View style={[styles.scoreCard, { backgroundColor: colors.field }]} accessible accessibilityLabel={`Score ${result.score} out of ${result.total}`}>
        <Text style={styles.scoreEmoji}>{perfect ? '🎉' : result.score / result.total >= 0.5 ? '👏' : '💪'}</Text>
        <Text style={[styles.score, { color: colors.text }]}>
          {result.score}/{result.total}
        </Text>
        <Text style={[styles.scoreMessage, { color: colors.textSecondary }]}>
          {perfect
            ? round.isRetry
              ? 'You got every missed item right this time. Galing!'
              : 'Perfect score! Galing!'
            : round.isRetry
              ? 'Getting closer. Try the ones you missed again.'
              : 'Nice work. Review the ones you missed below.'}
        </Text>
      </View>

      {result.reward ? <RewardCard reward={result.reward} /> : null}

      {saveError ? (
        <>
          <FormMessage message={`${saveError} Your score isn't saved yet.`} />
          <BrandButton label="Save my score" variant="outline" onPress={onSaveAgain} loading={saving} />
        </>
      ) : null}

      {missed.length > 0 ? (
        <>
          <Text style={[styles.sectionTitle, { color: colors.text }]} accessibilityRole="header">
            Missed items ({missed.length})
          </Text>
          {missed.map((item) => (
            <View key={item.id} style={[styles.missedCard, { backgroundColor: colors.field }]}>
              <Text style={[styles.missedPrompt, { color: colors.text }]}>{item.prompt}</Text>
              <Text style={[styles.missedLine, { color: colors.error }]}>Your answer: {givenFor(item.id) || '—'}</Text>
              <Text style={[styles.missedLine, { color: colors.text }]}>Correct answer: {item.answer}</Text>
              <Text style={[styles.feedbackText, { color: colors.textSecondary }]}>{item.explanation}</Text>
              <Text style={[styles.page, { color: colors.textSecondary }]}>📖 From page {item.source_page}</Text>
            </View>
          ))}
          <BrandButton label="Retry missed items only" onPress={onRetryMissed} />
        </>
      ) : null}

      <BrandButton label="Back to Library" variant={perfect ? 'primary' : 'outline'} onPress={() => router.navigate('/library')} />
    </>
  );
}

/** XP, streak and new badges from this round (worked out by the server). */
function RewardCard({ reward }: { reward: AttemptReward }) {
  const colors = useBrandColors();
  const badges = BADGES.filter((b) => reward.newBadges.includes(b.key));

  const xpLine =
    reward.bonusXp > 0 ? `+${reward.baseXp} XP  ·  +${reward.bonusXp} perfect bonus` : `+${reward.xp} XP`;
  const label = [
    reward.capped ? 'No XP: daily limit reached for this quiz' : `${reward.xp} XP earned`,
    reward.levelUp ? `Level up, now level ${reward.level}` : null,
    reward.goalJustMet ? `Daily goal done, streak ${reward.streak} days` : null,
    ...badges.map((b) => `New badge: ${b.title}`),
  ]
    .filter(Boolean)
    .join('. ');

  return (
    <View style={[styles.rewardCard, { borderColor: colors.accent }]} accessible accessibilityLabel={label}>
      {reward.capped ? (
        <Text style={[styles.rewardNote, { color: colors.textSecondary }]}>
          No XP this time: this quiz already gave you XP 3 times today. Your score is still saved.
        </Text>
      ) : (
        <Text style={[styles.rewardXp, { color: colors.text }]}>⭐ {xpLine}</Text>
      )}
      {reward.levelUp ? (
        <Text style={[styles.rewardLine, { color: colors.text }]}>⬆️ Level up! You&apos;re now level {reward.level}.</Text>
      ) : null}
      {reward.goalJustMet ? (
        <Text style={[styles.rewardLine, { color: colors.text }]}>
          🔥 Daily goal done. Streak: {reward.streak} {reward.streak === 1 ? 'day' : 'days'}
        </Text>
      ) : null}
      {badges.map((b) => (
        <Text key={b.key} style={[styles.rewardLine, { color: colors.text }]}>
          {b.emoji} New badge: {b.title}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: Spacing.five },
  progressWrap: { gap: 6 },
  progressText: { flexDirection: 'row', justifyContent: 'space-between' },
  progressLabel: { fontSize: 13, fontWeight: '700' },
  track: { height: 8, borderRadius: Radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: Radius.pill },
  prompt: { fontSize: 18, fontWeight: '800', lineHeight: 25 },
  choices: { gap: Spacing.two },
  tfRow: { flexDirection: 'row', gap: Spacing.two },
  choice: { borderWidth: 1.5, borderRadius: Radius.field, paddingHorizontal: Spacing.three, paddingVertical: 14 },
  choiceWide: { flex: 1, alignItems: 'center' },
  choiceText: { fontSize: 15, fontWeight: '600' },
  dimmed: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
  feedback: { borderRadius: Radius.card, borderWidth: 1.5, padding: Spacing.three, gap: 6 },
  feedbackTitle: { fontSize: 16, fontWeight: '800' },
  feedbackAnswer: { fontSize: 14, fontWeight: '700' },
  feedbackText: { fontSize: 14, lineHeight: 20 },
  page: { fontSize: 13, fontWeight: '700' },
  scoreCard: { borderRadius: Radius.card, padding: Spacing.four, alignItems: 'center', gap: Spacing.two },
  scoreEmoji: { fontSize: 44 },
  score: { fontSize: 40, fontWeight: '900' },
  scoreMessage: { fontSize: 15, textAlign: 'center', lineHeight: 21 },
  rewardCard: { borderRadius: Radius.card, borderWidth: 1.5, padding: Spacing.three, gap: 6, alignItems: 'center' },
  rewardXp: { fontSize: 18, fontWeight: '900', textAlign: 'center' },
  rewardLine: { fontSize: 14, fontWeight: '700', textAlign: 'center' },
  rewardNote: { fontSize: 14, lineHeight: 20, textAlign: 'center' },
  sectionTitle: { fontSize: 15, fontWeight: '800', marginTop: Spacing.two },
  missedCard: { borderRadius: Radius.card, padding: Spacing.three, gap: 6 },
  missedPrompt: { fontSize: 15, fontWeight: '700', lineHeight: 21 },
  missedLine: { fontSize: 14, fontWeight: '600' },
  backdrop: { flex: 1, backgroundColor: 'rgba(16, 32, 47, 0.5)', alignItems: 'center', justifyContent: 'center', padding: Spacing.four },
  dialog: { width: '100%', maxWidth: 360, borderRadius: Radius.card, padding: Spacing.four, gap: Spacing.three },
  dialogTitle: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  dialogText: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
