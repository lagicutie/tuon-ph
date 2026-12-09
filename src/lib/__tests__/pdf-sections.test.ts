import { describe, expect, it } from '@jest/globals';

import {
  buildSections,
  cleanPageText,
  isLikelyScanned,
  splitPage,
} from '../../../supabase/functions/_shared/pdf-sections';

describe('cleanPageText', () => {
  it('joins hyphenated words, collapses spaces and keeps paragraphs', () => {
    expect(cleanPageText('Photo-\nsynthesis   happens\r\n\n\n\nin   leaves.\u0000')).toBe(
      'Photosynthesis happens\n\nin leaves.',
    );
  });

  it('keeps hyphens that are part of names', () => {
    expect(cleanPageText('Fill-\nIn')).toBe('Fill-\nIn');
  });
});

describe('isLikelyScanned', () => {
  it('flags PDFs with (almost) no text', () => {
    expect(isLikelyScanned([])).toBe(true);
    expect(isLikelyScanned(['', ' ', '3'])).toBe(true);
  });

  it('accepts real text pages', () => {
    const page = 'The mitochondria is the powerhouse of the cell. '.repeat(3);
    expect(isLikelyScanned([page, page])).toBe(false);
  });
});

describe('splitPage / buildSections', () => {
  it('keeps short pages whole', () => {
    expect(splitPage('Short page.')).toEqual(['Short page.']);
  });

  it('splits long pages at sentence ends without losing text', () => {
    const sentence = 'Cells divide by mitosis. ';
    const text = sentence.repeat(200).trim();
    const chunks = splitPage(text, 300);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(300);
      expect(chunk.endsWith('.')).toBe(true);
    }
    expect(chunks.join(' ')).toBe(text);
  });

  it('hard-cuts a single word longer than the limit', () => {
    expect(splitPage('x'.repeat(25), 10)).toEqual(['x'.repeat(10), 'x'.repeat(10), 'x'.repeat(5)]);
  });

  it('numbers pages from 1 and positions in order', () => {
    const sections = buildSections(['Page 1 text.', 'Page 2 text.', 'Page 3 text.']);
    expect(sections).toEqual([
      { page: 1, position: 0, content: 'Page 1 text.' },
      { page: 2, position: 1, content: 'Page 2 text.' },
      { page: 3, position: 2, content: 'Page 3 text.' },
    ]);
  });

  it('skips empty pages but keeps later page numbers correct', () => {
    expect(buildSections(['Intro.', '', 'Summary.']).map((s) => s.page)).toEqual([1, 3]);
  });
});
