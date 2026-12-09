import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_BAR_HEIGHT } from '@/components/app-tabs';
import { BrandButton } from '@/components/auth/brand-button';
import { FormMessage } from '@/components/auth/form-message';
import { EmptyState } from '@/components/empty-state';
import { TabScreen } from '@/components/tab-screen';
import { Radius, Spacing } from '@/constants/theme';
import { useBrandColors } from '@/hooks/use-brand-colors';
import { useProgress } from '@/hooks/use-progress';
import { fileStatusText, friendlyFileError, groupFilesBySubject, type StudyFile } from '@/lib/files';
import { listFiles, retryExtraction } from '@/lib/files-api';
import { masteryLabel, type Mastery } from '@/lib/progress';
import { quizSummaryText } from '@/lib/quiz';

/** Check again this often while any file is still being read. */
const POLL_MS = 3000;
/** A file still "processing" after this long probably lost its server call; offer a retry. */
const STUCK_AFTER_MS = 2 * 60 * 1000;

/** Figma "My library": the student's files, grouped by subject. */
export default function LibraryScreen() {
  const colors = useBrandColors();
  const insets = useSafeAreaInsets();
  const [files, setFiles] = useState<StudyFile[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const loadingRef = useRef(false);
  const { progress } = useProgress();

  const load = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    try {
      setFiles(await listFiles());
      setError(null);
    } catch (e) {
      setError(friendlyFileError(e));
    } finally {
      loadingRef.current = false;
    }
  }, []);

  // Reload whenever the tab comes into view (e.g. after an upload).
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // While a PDF is being read, keep checking until it's Ready or Failed.
  const hasProcessing = files?.some((f) => f.status === 'processing') ?? false;
  useEffect(() => {
    if (!hasProcessing) return;
    const timer = setInterval(load, POLL_MS);
    return () => clearInterval(timer);
  }, [hasProcessing, load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const addButton = (
    <Pressable
      onPress={() => router.push('/library/add')}
      accessibilityRole="button"
      accessibilityLabel="Add a PDF"
      style={({ pressed }) => [
        styles.fab,
        { backgroundColor: colors.primary, bottom: TAB_BAR_HEIGHT + Math.max(insets.bottom, Spacing.two) + Spacing.three },
        pressed && styles.pressed,
      ]}>
      <Text style={[styles.fabIcon, { color: colors.onPrimary }]}>+</Text>
    </Pressable>
  );

  let body: ReactNode;
  if (files === null && !error) {
    body = <ActivityIndicator color={colors.accent} style={styles.loading} accessibilityLabel="Loading your files" />;
  } else if (files === null) {
    body = (
      <>
        <FormMessage message={error} />
        <BrandButton label="Try again" variant="outline" onPress={load} />
      </>
    );
  } else if (files.length === 0) {
    body = (
      <EmptyState
        emoji="☁️"
        title="No files yet"
        message="Upload a PDF of your notes or handouts. Tuon PH reads it page by page so your quizzes can point back to the source."
        action={<BrandButton label="Add your first PDF" onPress={() => router.push('/library/add')} />}
      />
    );
  } else {
    body = (
      <>
        {error ? <FormMessage message={error} /> : null}
        {groupFilesBySubject(files).map((group) => (
          <View key={group.subjectId} style={styles.group}>
            <Text style={[styles.groupTitle, { color: colors.text }]} accessibilityRole="header">
              {group.subjectName}
            </Text>
            {group.files.map((file) => (
              <FileCard key={file.id} file={file} mastery={progress?.byFile[file.id]} onRetried={load} />
            ))}
          </View>
        ))}
      </>
    );
  }

  return (
    <View style={styles.flex}>
      <TabScreen title="My library" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        {body}
      </TabScreen>
      {files && files.length > 0 ? addButton : null}
    </View>
  );
}

function FileCard({ file, mastery, onRetried }: { file: StudyFile; mastery?: Mastery; onRetried: () => void }) {
  const colors = useBrandColors();
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  const isStuck = file.status === 'processing' && now - new Date(file.created_at).getTime() > STUCK_AFTER_MS;

  const statusColor =
    file.status === 'failed' ? colors.error : file.status === 'ready' ? colors.text : colors.textSecondary;

  const retry = async () => {
    setRetrying(true);
    setRetryError(null);
    try {
      await retryExtraction(file.id);
      onRetried();
    } catch (e) {
      setRetryError(friendlyFileError(e));
    } finally {
      setRetrying(false);
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.field }]}>
      {/* Read as one item by screen readers; the buttons below stay separately reachable. */}
      <View style={styles.cardRow} accessible accessibilityLabel={`${file.name}, ${fileStatusText(file)}`}>
        <Text style={styles.cardIcon} accessibilityElementsHidden importantForAccessibility="no">
          {file.status === 'failed' ? '⚠️' : '📄'}
        </Text>
        <View style={styles.cardText}>
          <Text style={[styles.fileName, { color: colors.text }]} numberOfLines={2}>
            {file.name}
          </Text>
          <View style={styles.statusRow}>
            {file.status === 'processing' ? <ActivityIndicator size="small" color={colors.accent} /> : null}
            <Text style={[styles.status, { color: statusColor }]}>{fileStatusText(file)}</Text>
          </View>
        </View>
      </View>

      {file.labels.length > 0 ? (
        <View style={styles.labels}>
          {file.labels.map((label) => (
            <Text key={label} style={[styles.label, { color: colors.text, backgroundColor: colors.background }]}>
              {label}
            </Text>
          ))}
        </View>
      ) : null}

      {mastery ? (
        <Text style={[styles.mastery, { color: colors.textSecondary }]}>
          📈 {mastery.percent}% mastery · {masteryLabel(mastery)}
        </Text>
      ) : null}

      {file.status === 'failed' && file.error ? (
        <Text style={[styles.errorText, { color: colors.error }]}>{file.error}</Text>
      ) : null}

      {isStuck ? <BrandButton label="Try reading it again" variant="outline" onPress={retry} loading={retrying} /> : null}
      {retryError ? <Text style={[styles.errorText, { color: colors.error }]}>{retryError}</Text> : null}

      {file.status === 'ready' && file.quizzes?.length ? (
        <View style={styles.quizzes}>
          {file.quizzes.map((quiz, i) => (
            <Pressable
              key={quiz.id}
              onPress={() => router.push({ pathname: '/library/quiz/[id]', params: { id: quiz.id } })}
              accessibilityRole="button"
              accessibilityLabel={`Open quiz ${i + 1}: ${quizSummaryText(quiz)}`}
              style={({ pressed }) => [styles.quizRow, { backgroundColor: colors.background }, pressed && styles.pressed]}>
              <Text style={styles.quizIcon}>📝</Text>
              <Text style={[styles.quizText, { color: colors.text }]} numberOfLines={2}>
                {quizSummaryText(quiz)}
              </Text>
              <Text style={[styles.quizChevron, { color: colors.textSecondary }]}>›</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <BrandButton
        label={file.quizzes?.length ? 'Create another quiz' : 'Create quiz'}
        variant={file.quizzes?.length ? 'outline' : 'primary'}
        disabled={file.status !== 'ready'}
        accessibilityHint={file.status === 'ready' ? undefined : 'Available once the file is Ready'}
        onPress={() =>
          router.push({ pathname: '/library/quiz/new', params: { fileId: file.id, fileName: file.name } })
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loading: { marginTop: Spacing.five },
  group: { gap: Spacing.two },
  groupTitle: { fontSize: 15, fontWeight: '800', marginTop: Spacing.two },
  card: { borderRadius: Radius.card, padding: Spacing.three, gap: Spacing.two },
  cardRow: { flexDirection: 'row', gap: Spacing.three, alignItems: 'center' },
  cardIcon: { fontSize: 26 },
  cardText: { flex: 1, gap: 4 },
  fileName: { fontSize: 15, fontWeight: '700' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  status: { fontSize: 13, fontWeight: '600' },
  labels: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  label: {
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  errorText: { fontSize: 13, lineHeight: 18 },
  mastery: { fontSize: 13, fontWeight: '700' },
  quizzes: { gap: 6 },
  quizRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderRadius: Radius.field,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
  },
  quizIcon: { fontSize: 18 },
  quizText: { flex: 1, fontSize: 13, fontWeight: '700' },
  quizChevron: { fontSize: 22, fontWeight: '600' },
  fab: {
    position: 'absolute',
    right: Spacing.four,
    width: 56,
    height: 56,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#243b53',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  fabIcon: { fontSize: 30, lineHeight: 34, fontWeight: '600' },
  pressed: { opacity: 0.85 },
});
