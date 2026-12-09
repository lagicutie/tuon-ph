/**
 * Pure text helpers for the extract-file Edge Function. No Deno or Node APIs here,
 * so the same file is unit-tested with Jest in the app (src/lib/__tests__).
 */

export const MAX_PAGES = 60;
/** Target section size: small enough for AI prompts and page-cited answers. */
export const SECTION_MAX_CHARS = 1200;
/** Fewer readable characters than this per page on average means a scanned (image-only) PDF. */
export const MIN_CHARS_PER_PAGE = 40;

export type Section = { page: number; position: number; content: string };

/** Tidies text pulled from one PDF page. */
export function cleanPageText(raw: string): string {
  return (
    raw
      // Control characters PDFs sometimes contain (keep newlines and tabs).
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .replace(/\r\n?/g, '\n')
      // Words broken across lines with a hyphen: "photo-\nsynthesis" -> "photosynthesis".
      .replace(/(\p{L})-\n(\p{Ll})/gu, '$1$2')
      .replace(/[ \t ]+/g, ' ')
      .replace(/ *\n */g, '\n')
      // Keep paragraph breaks, drop runs of blank lines.
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  );
}

/** True when the file has too little real text to be a text-based PDF. */
export function isLikelyScanned(pages: readonly string[]): boolean {
  if (pages.length === 0) return true;
  const letters = pages.reduce((sum, page) => sum + (page.match(/[\p{L}\p{N}]/gu)?.length ?? 0), 0);
  return letters / pages.length < MIN_CHARS_PER_PAGE;
}

/** Splits one page into chunks of at most maxChars, preferring paragraph, then sentence, then word breaks. */
export function splitPage(text: string, maxChars = SECTION_MAX_CHARS): string[] {
  const chunks: string[] = [];
  let rest = text.trim();

  while (rest.length > maxChars) {
    const window = rest.slice(0, maxChars + 1);
    let cut = window.lastIndexOf('\n\n');
    if (cut < maxChars * 0.4) {
      const sentenceEnd = Math.max(
        window.lastIndexOf('. '),
        window.lastIndexOf('? '),
        window.lastIndexOf('! '),
        window.lastIndexOf('.\n'),
      );
      cut = sentenceEnd >= maxChars * 0.4 ? sentenceEnd + 1 : -1;
    }
    if (cut < maxChars * 0.4) cut = window.lastIndexOf(' ');
    if (cut <= 0) cut = maxChars; // one very long "word": hard cut

    chunks.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) chunks.push(rest);
  return chunks;
}

/** Turns cleaned page texts (index 0 = page 1) into ordered sections that keep their page number. */
export function buildSections(pages: readonly string[], maxChars = SECTION_MAX_CHARS): Section[] {
  const sections: Section[] = [];
  pages.forEach((pageText, index) => {
    for (const content of splitPage(pageText, maxChars)) {
      sections.push({ page: index + 1, position: sections.length, content });
    }
  });
  return sections;
}
