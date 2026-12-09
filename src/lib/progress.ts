/**
 * Progress (T-006): mastery per file and subject, weak pages and milestones,
 * worked out from the student's saved quiz attempts. Display only: nothing here
 * is awarded, so it runs in the app on data the student can already read.
 */

/** Mastered at this share of questions right, with at least MASTERY_MIN_ANSWERED answered. */
export const MASTERY_THRESHOLD = 80;
export const MASTERY_MIN_ANSWERED = 5;
/** How many weak pages to show per file. */
export const WEAK_PAGES_SHOWN = 3;

export type ProgressAttempt = {
  created_at: string;
  is_retry: boolean;
  answers: { item_id: number; correct: boolean }[];
};
export type ProgressItem = { id: number; file_id: string; source_page: number };
export type ProgressFile = { id: string; name: string; subject: { id: string; name: string } | null };

export type Mastery = { correct: number; answered: number; percent: number };
export type MasteryLabel = 'Just started' | 'Getting there' | 'Mastered';
export type WeakPage = { page: number; missed: number };

export type FileProgress = { id: string; name: string; mastery: Mastery; weakPages: WeakPage[] };
export type SubjectProgress = { id: string; name: string; mastery: Mastery; files: FileProgress[] };

export type Milestones = {
  quizzesFinished: number;
  questionsAnswered: number;
  bestStreak: number;
  filesMastered: number;
};

export type Progress = {
  subjects: SubjectProgress[];
  /** Mastery by file id, for the Library cards. */
  byFile: Record<string, Mastery>;
  milestones: Milestones;
  hasData: boolean;
};

function mastery(correct: number, answered: number): Mastery {
  return { correct, answered, percent: answered ? Math.round((correct / answered) * 100) : 0 };
}

export function masteryLabel(m: Mastery): MasteryLabel {
  if (m.percent >= MASTERY_THRESHOLD) return m.answered >= MASTERY_MIN_ANSWERED ? 'Mastered' : 'Getting there';
  return m.percent >= 50 ? 'Getting there' : 'Just started';
}

export function isMastered(m: Mastery): boolean {
  return m.percent >= MASTERY_THRESHOLD && m.answered >= MASTERY_MIN_ANSWERED;
}

/** The latest answer to each question (retry rounds included), by item id. */
export function latestAnswers(attempts: readonly ProgressAttempt[]): Map<number, boolean> {
  const latest = new Map<number, boolean>();
  const ordered = [...attempts].sort((a, b) => a.created_at.localeCompare(b.created_at));
  for (const attempt of ordered) {
    for (const answer of attempt.answers ?? []) latest.set(answer.item_id, answer.correct === true);
  }
  return latest;
}

export function computeProgress(input: {
  attempts: readonly ProgressAttempt[];
  items: readonly ProgressItem[];
  files: readonly ProgressFile[];
  longestStreak: number;
}): Progress {
  const latest = latestAnswers(input.attempts);
  const itemById = new Map(input.items.map((item) => [item.id, item]));

  // Tally per file. Items of deleted files are gone (cascade), so they're skipped.
  const perFile = new Map<string, { correct: number; answered: number; missedByPage: Map<number, number> }>();
  for (const [itemId, correct] of latest) {
    const item = itemById.get(itemId);
    if (!item) continue;
    const tally = perFile.get(item.file_id) ?? { correct: 0, answered: 0, missedByPage: new Map() };
    tally.answered += 1;
    if (correct) tally.correct += 1;
    else tally.missedByPage.set(item.source_page, (tally.missedByPage.get(item.source_page) ?? 0) + 1);
    perFile.set(item.file_id, tally);
  }

  const byFile: Record<string, Mastery> = {};
  const subjects = new Map<string, SubjectProgress>();
  for (const file of input.files) {
    const tally = perFile.get(file.id);
    if (!tally) continue;
    const fileMastery = mastery(tally.correct, tally.answered);
    byFile[file.id] = fileMastery;

    const weakPages = [...tally.missedByPage.entries()]
      .map(([page, missed]) => ({ page, missed }))
      .sort((a, b) => b.missed - a.missed || a.page - b.page)
      .slice(0, WEAK_PAGES_SHOWN);

    const subjectId = file.subject?.id ?? 'none';
    const subject = subjects.get(subjectId) ?? {
      id: subjectId,
      name: file.subject?.name ?? 'No subject',
      mastery: mastery(0, 0),
      files: [],
    };
    subject.files.push({ id: file.id, name: file.name, mastery: fileMastery, weakPages });
    subject.mastery = mastery(subject.mastery.correct + tally.correct, subject.mastery.answered + tally.answered);
    subjects.set(subjectId, subject);
  }

  const subjectList = [...subjects.values()].sort((a, b) => a.name.localeCompare(b.name));
  for (const subject of subjectList) subject.files.sort((a, b) => a.name.localeCompare(b.name));

  return {
    subjects: subjectList,
    byFile,
    milestones: {
      quizzesFinished: input.attempts.filter((a) => !a.is_retry).length,
      questionsAnswered: input.attempts.reduce((sum, a) => sum + (a.answers?.length ?? 0), 0),
      bestStreak: input.longestStreak,
      filesMastered: Object.values(byFile).filter(isMastered).length,
    },
    hasData: input.attempts.length > 0,
  };
}
