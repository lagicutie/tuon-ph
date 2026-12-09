import { describe, expect, it } from '@jest/globals';

import {
  fileStatusText,
  formatBytes,
  friendlyFileError,
  groupFilesBySubject,
  isPdf,
  MAX_LABELS,
  toggleLabel,
  validatePickedFile,
  validateSubjectName,
  type StudyFile,
} from '../files';

const pdf = { uri: 'file:///notes.pdf', name: 'Biology Notes.pdf', size: 2_000_000, mimeType: 'application/pdf' };

describe('validatePickedFile', () => {
  it('accepts a PDF under the limit', () => {
    expect(validatePickedFile(pdf)).toBeNull();
  });

  it('rejects images and other files', () => {
    expect(validatePickedFile({ ...pdf, name: 'notes.jpg', mimeType: 'image/jpeg' })).toMatch(/Only PDF/);
    expect(validatePickedFile({ ...pdf, name: 'notes.docx', mimeType: 'application/vnd.openxmlformats' })).toMatch(
      /Only PDF/,
    );
    // An image renamed to .pdf is still caught by its type.
    expect(validatePickedFile({ ...pdf, name: 'photo.pdf', mimeType: 'image/png' })).toMatch(/Only PDF/);
  });

  it('trusts the .pdf name when the phone reports a generic type', () => {
    expect(isPdf({ name: 'notes.PDF', mimeType: 'application/octet-stream' })).toBe(true);
    expect(isPdf({ name: 'notes.pdf', mimeType: null })).toBe(true);
  });

  it('rejects files over 10 MB, stating the limit', () => {
    expect(validatePickedFile({ ...pdf, size: 12 * 1024 * 1024 })).toBe('This PDF is 12 MB. The limit is 10 MB.');
    expect(validatePickedFile({ ...pdf, size: 10 * 1024 * 1024 })).toBeNull();
    expect(validatePickedFile({ ...pdf, size: 0 })).toMatch(/empty/);
  });
});

describe('subjects and labels', () => {
  it('requires a new, non-empty subject name', () => {
    expect(validateSubjectName('  ')).toBe('Type a subject name.');
    expect(validateSubjectName('Biology', [{ name: 'biology' }])).toBe('You already have this subject.');
    expect(validateSubjectName('Statistics', [{ name: 'Biology' }])).toBeNull();
  });

  it('toggles labels case-insensitively and caps how many', () => {
    expect(toggleLabel([], ' Prelim ')).toEqual(['Prelim']);
    expect(toggleLabel(['Prelim'], 'prelim')).toEqual([]);
    const full = ['A', 'B', 'C', 'D', 'E'];
    expect(full).toHaveLength(MAX_LABELS);
    expect(toggleLabel(full, 'F')).toEqual(full);
    expect(toggleLabel(['A'], '   ')).toEqual(['A']);
  });
});

describe('library display', () => {
  const file = (over: Partial<StudyFile>): StudyFile => ({
    id: Math.random().toString(),
    name: 'x.pdf',
    size_bytes: 1,
    labels: [],
    status: 'ready',
    page_count: 3,
    error: null,
    created_at: '2026-12-09T00:00:00Z',
    subject: { id: 's1', name: 'Biology' },
    ...over,
  });

  it('groups by subject A–Z with newest files first', () => {
    const groups = groupFilesBySubject([
      file({ name: 'old.pdf', created_at: '2026-12-01T00:00:00Z' }),
      file({ name: 'stats.pdf', subject: { id: 's2', name: 'Algebra' } }),
      file({ name: 'new.pdf', created_at: '2026-12-09T00:00:00Z' }),
    ]);
    expect(groups.map((g) => g.subjectName)).toEqual(['Algebra', 'Biology']);
    expect(groups[1].files.map((f) => f.name)).toEqual(['new.pdf', 'old.pdf']);
  });

  it('describes each status', () => {
    expect(fileStatusText({ status: 'processing', page_count: null })).toBe('Reading your PDF…');
    expect(fileStatusText({ status: 'ready', page_count: 12 })).toBe('Ready · 12 pages');
    expect(fileStatusText({ status: 'ready', page_count: 1 })).toBe('Ready · 1 page');
    expect(fileStatusText({ status: 'failed', page_count: null })).toBe('Couldn’t read text');
  });

  it('formats sizes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(1.5 * 1024 * 1024)).toBe('1.5 MB');
  });
});

describe('friendlyFileError', () => {
  it('explains storage and network errors', () => {
    expect(friendlyFileError(new Error('The object exceeded the maximum allowed size'))).toMatch(/too big/);
    expect(friendlyFileError({ message: 'mime type application/zip is not supported' })).toMatch(/Only PDF/);
    expect(friendlyFileError(new TypeError('Network request failed'))).toMatch(/No connection/);
    expect(friendlyFileError(new Error('new row violates row-level security policy'))).toBe(
      'Something went wrong. Please try again.',
    );
  });
});
