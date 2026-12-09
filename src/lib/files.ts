/** Types and rules for subjects and uploaded study files (ticket T-001). */

import type { QuizSummary } from '@/lib/quiz';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // keep in sync with the files table and storage bucket
export const MAX_UPLOAD_PAGES = 60; // checked on the server (supabase/functions/_shared/pdf-sections.ts)

export const LABEL_SUGGESTIONS = ['Prelim', 'Midterm', 'Finals', 'Lecture', 'Module', 'Chapter 1'] as const;
export const MAX_LABELS = 5;

export type Subject = {
  id: string;
  name: string;
  created_at: string;
};

export type FileStatus = 'processing' | 'ready' | 'failed';

export type StudyFile = {
  id: string;
  name: string;
  size_bytes: number;
  labels: string[];
  status: FileStatus;
  page_count: number | null;
  error: string | null;
  created_at: string;
  subject: { id: string; name: string } | null;
  /** Quizzes made from this file, newest first. */
  quizzes?: QuizSummary[];
};

/** What the document picker gives us, on any platform. */
export type PickedFile = {
  uri: string;
  name: string;
  size?: number | null;
  mimeType?: string | null;
  /** Web only: the browser File object. */
  webFile?: Blob | null;
};

export function isPdf(file: Pick<PickedFile, 'name' | 'mimeType'>): boolean {
  const byType = file.mimeType?.toLowerCase() === 'application/pdf';
  const byName = file.name.toLowerCase().endsWith('.pdf');
  // Some Android file managers report a generic type, so trust the .pdf name then.
  return byType || (byName && (!file.mimeType || file.mimeType === 'application/octet-stream'));
}

/** Checks a picked file before uploading. Returns an error message or null. */
export function validatePickedFile(file: PickedFile): string | null {
  if (!isPdf(file)) return 'Only PDF files are supported for now. Photos and other files can’t be uploaded.';
  if (file.size != null && file.size > MAX_UPLOAD_BYTES) {
    return `This PDF is ${formatBytes(file.size)}. The limit is ${formatBytes(MAX_UPLOAD_BYTES)}.`;
  }
  if (file.size === 0) return 'This file is empty.';
  return null;
}

export function validateSubjectName(name: string, existing: readonly Pick<Subject, 'name'>[] = []): string | null {
  const value = name.trim();
  if (!value) return 'Type a subject name.';
  if (value.length > 40) return 'Keep the subject name under 40 characters.';
  if (existing.some((s) => s.name.trim().toLowerCase() === value.toLowerCase())) {
    return 'You already have this subject.';
  }
  return null;
}

/** Trims a label and limits its length; returns '' if nothing is left. */
export function normalizeLabel(label: string): string {
  return label.trim().replace(/\s+/g, ' ').slice(0, 24);
}

/** Adds or removes a label (case-insensitive), keeping at most MAX_LABELS. */
export function toggleLabel(labels: readonly string[], label: string): string[] {
  const value = normalizeLabel(label);
  if (!value) return [...labels];
  const exists = labels.some((l) => l.toLowerCase() === value.toLowerCase());
  if (exists) return labels.filter((l) => l.toLowerCase() !== value.toLowerCase());
  if (labels.length >= MAX_LABELS) return [...labels];
  return [...labels, value];
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} MB`;
}

export type SubjectGroup = { subjectId: string; subjectName: string; files: StudyFile[] };

/** Groups files by subject (A–Z), newest file first inside each subject. */
export function groupFilesBySubject(files: readonly StudyFile[]): SubjectGroup[] {
  const groups = new Map<string, SubjectGroup>();
  for (const file of files) {
    const id = file.subject?.id ?? 'none';
    const name = file.subject?.name ?? 'No subject';
    if (!groups.has(id)) groups.set(id, { subjectId: id, subjectName: name, files: [] });
    groups.get(id)!.files.push(file);
  }
  for (const group of groups.values()) {
    group.files.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  return [...groups.values()].sort((a, b) => a.subjectName.localeCompare(b.subjectName));
}

export function fileStatusText(file: Pick<StudyFile, 'status' | 'page_count'>): string {
  if (file.status === 'processing') return 'Reading your PDF…';
  if (file.status === 'failed') return 'Couldn’t read text';
  return file.page_count === 1 ? 'Ready · 1 page' : `Ready · ${file.page_count ?? '?'} pages`;
}

/** Short, friendly text for upload and storage errors. */
export function friendlyFileError(error: unknown): string {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error && 'message' in error
        ? String((error as { message: unknown }).message)
        : '';
  const m = message.toLowerCase();
  if (m.includes('exceeded the maximum allowed size') || m.includes('payload too large')) {
    return `This PDF is too big. The limit is ${formatBytes(MAX_UPLOAD_BYTES)}.`;
  }
  if (m.includes('mime type') || m.includes('invalid_mime_type')) return 'Only PDF files are supported for now.';
  if (m.includes('network') || m.includes('fetch') || m.includes('failed to send')) {
    return 'No connection. Check your internet and try again.';
  }
  if (m.includes('already have this subject')) return 'You already have this subject.';
  if (m.includes('log in')) return 'Please log in again.';
  // Messages written by our own server function are already friendly.
  if (message && message.length < 160 && /[.!]$/.test(message) && !m.includes('row-level security')) return message;
  return 'Something went wrong. Please try again.';
}
