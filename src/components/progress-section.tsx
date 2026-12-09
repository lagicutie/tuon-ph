import { router } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { BrandButton } from '@/components/auth/brand-button';
import { FormMessage } from '@/components/auth/form-message';
import { EmptyState } from '@/components/empty-state';
import { ProgressBar } from '@/components/progress-bar';
import { Radius, Spacing } from '@/constants/theme';
import { useBrandColors } from '@/hooks/use-brand-colors';
import { masteryLabel, type FileProgress, type Progress, type SubjectProgress } from '@/lib/progress';

type Props = { progress: Progress | null; error: string | null; onRetry: () => void };

/** Profile → Progress: milestones, then mastery and weak pages per subject and file (T-006). */
export function ProgressSection({ progress, error, onRetry }: Props) {
  const colors = useBrandColors();

  let body;
  if (!progress && !error) {
    body = <ActivityIndicator color={colors.accent} accessibilityLabel="Loading your progress" />;
  } else if (!progress) {
    body = (
      <>
        <FormMessage message={error} />
        <BrandButton label="Try again" variant="outline" onPress={onRetry} />
      </>
    );
  } else if (!progress.hasData) {
    body = (
      <EmptyState
        emoji="📈"
        title="No progress yet"
        message="Finish a quiz and you'll see how well you know each file and subject, and which pages to review."
        action={<BrandButton label="Go to Library" onPress={() => router.navigate('/library')} />}
      />
    );
  } else {
    const m = progress.milestones;
    body = (
      <>
        <View style={styles.tiles}>
          <Milestone emoji="📝" value={m.quizzesFinished} label="quizzes finished" />
          <Milestone emoji="✅" value={m.questionsAnswered} label="questions answered" />
          <Milestone emoji="🔥" value={m.bestStreak} label="best streak (days)" />
          <Milestone emoji="🏅" value={m.filesMastered} label="files mastered" />
        </View>
        {progress.subjects.map((subject) => (
          <SubjectCard key={subject.id} subject={subject} />
        ))}
      </>
    );
  }

  return (
    <View style={styles.section}>
      <Text style={[styles.heading, { color: colors.text }]} accessibilityRole="header">
        Progress
      </Text>
      {body}
    </View>
  );
}

function Milestone({ emoji, value, label }: { emoji: string; value: number; label: string }) {
  const colors = useBrandColors();
  return (
    <View style={[styles.tile, { backgroundColor: colors.field }]} accessible accessibilityLabel={`${value} ${label}`}>
      <Text style={styles.tileEmoji}>{emoji}</Text>
      <Text style={[styles.tileValue, { color: colors.text }]}>{value}</Text>
      <Text style={[styles.tileLabel, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  );
}

function SubjectCard({ subject }: { subject: SubjectProgress }) {
  const colors = useBrandColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.field }]}>
      <View
        accessible
        accessibilityLabel={`${subject.name}: ${subject.mastery.percent}% mastery, ${masteryLabel(subject.mastery)}`}
        style={styles.gap}>
        <View style={styles.row}>
          <Text style={[styles.subjectName, { color: colors.text }]} numberOfLines={1}>
            {subject.name}
          </Text>
          <Text style={[styles.percent, { color: colors.text }]}>{subject.mastery.percent}%</Text>
        </View>
        <ProgressBar value={subject.mastery.percent / 100} />
        <Text style={[styles.meta, { color: colors.textSecondary }]}>
          {masteryLabel(subject.mastery)} · {subject.mastery.correct}/{subject.mastery.answered} questions right
        </Text>
      </View>
      {subject.files.map((file) => (
        <FileRow key={file.id} file={file} />
      ))}
    </View>
  );
}

function FileRow({ file }: { file: FileProgress }) {
  const colors = useBrandColors();
  const weak = file.weakPages.map((w) => `page ${w.page} (${w.missed} missed)`).join(', ');
  return (
    <View
      style={[styles.file, { backgroundColor: colors.background }]}
      accessible
      accessibilityLabel={`${file.name}: ${file.mastery.percent}%. ${weak ? `Review ${weak}.` : 'No missed questions.'}`}>
      <View style={styles.row}>
        <Text style={[styles.fileName, { color: colors.text }]} numberOfLines={2}>
          📄 {file.name}
        </Text>
        <Text style={[styles.filePercent, { color: colors.text }]}>{file.mastery.percent}%</Text>
      </View>
      <ProgressBar value={file.mastery.percent / 100} />
      {file.weakPages.length ? (
        <View style={styles.weakList}>
          {file.weakPages.map((w) => (
            <Text key={w.page} style={[styles.weak, { color: colors.text, borderColor: colors.border }]}>
              📖 Review page {w.page} · {w.missed} missed
            </Text>
          ))}
        </View>
      ) : (
        <Text style={[styles.meta, { color: colors.textSecondary }]}>No missed questions right now. Galing!</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.three },
  heading: { fontSize: 18, fontWeight: '800', marginTop: Spacing.two },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  tile: { flexGrow: 1, flexBasis: '45%', borderRadius: Radius.card, paddingVertical: Spacing.three, alignItems: 'center', gap: 2 },
  tileEmoji: { fontSize: 22 },
  tileValue: { fontSize: 22, fontWeight: '900' },
  tileLabel: { fontSize: 12, fontWeight: '600', textAlign: 'center' },
  card: { borderRadius: Radius.card, padding: Spacing.three, gap: Spacing.three },
  gap: { gap: Spacing.two },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.two },
  subjectName: { flex: 1, fontSize: 16, fontWeight: '800' },
  percent: { fontSize: 18, fontWeight: '900' },
  meta: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
  file: { borderRadius: Radius.field, padding: Spacing.three, gap: Spacing.two },
  fileName: { flex: 1, fontSize: 14, fontWeight: '700' },
  filePercent: { fontSize: 15, fontWeight: '800' },
  weakList: { gap: 6 },
  weak: { fontSize: 13, fontWeight: '600', borderWidth: 1, borderRadius: Radius.pill, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start', overflow: 'hidden' },
});
