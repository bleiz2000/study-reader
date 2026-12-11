import { findBook, type Book } from './data/books';
import type { Profile } from './storage';

type Locator = { kind: 'pdf-page' | 'text-section' | 'legacy-index'; index: number };
type NoteLocator = Locator | { kind: 'book' };
type BookState = {
  position?: Locator;
  bookmarks: Locator[];
  notes: { locator: NoteLocator; text: string }[];
};
type ExportEntry = { book?: Book; state: BookState };

function parseAnnotationKey(key: string) {
  const separator = key.lastIndexOf(':');
  const value = key.slice(separator + 1);
  const index = Number(value);
  if (separator <= 0 || !/^\d+$/.test(value) || !Number.isSafeInteger(index)) return undefined;
  return { id: key.slice(0, separator), index };
}

function locatorFor(book: Book | undefined, index: number): Locator {
  const kind = book?.format === 'PDF' ? 'pdf-page' : book?.format === 'TXT' ? 'text-section' : 'legacy-index';
  return { kind, index };
}

function createReadingExport(profile: Profile) {
  const entries = new Map<string, ExportEntry>();

  function entryFor(id: string) {
    const existing = entries.get(id);
    if (existing) return existing;
    const entry: ExportEntry = { book: findBook(id, profile.imports), state: { bookmarks: [], notes: [] } };
    entries.set(id, entry);
    return entry;
  }

  for (const { id } of profile.imports) entryFor(id);
  const last = typeof profile.last === 'string' && profile.last ? profile.last : undefined;
  if (last) entryFor(last);

  for (const [id, index] of Object.entries(profile.pos)) {
    if (!id || !Number.isSafeInteger(index) || index < 0) continue;
    const { book, state } = entryFor(id);
    state.position = locatorFor(book, index);
  }

  for (const [key, marked] of Object.entries(profile.marks)) {
    const anchor = parseAnnotationKey(key);
    if (!anchor || marked !== true) continue;
    const { book, state } = entryFor(anchor.id);
    state.bookmarks.push(locatorFor(book, anchor.index));
  }

  for (const [key, text] of Object.entries(profile.notes)) {
    const anchor = parseAnnotationKey(key);
    if (!anchor || typeof text !== 'string' || text.trim() === '') continue;
    const { book, state } = entryFor(anchor.id);
    const locator = book?.format === 'PDF' && anchor.index === 0
      ? { kind: 'book' } as const
      : locatorFor(book, anchor.index);
    state.notes.push({ locator, text });
  }

  const { locale, theme, lite, darkPdf, size, leading, width, preset } = profile;
  return {
    schema: 'study-reader/reading-data',
    version: 1,
    exportedAt: new Date().toISOString(),
    annotations: profile.annotations,
    lastOpenedBookId: last,
    settings: { locale, theme, lite, darkPdf, size, leading, width, preset },
    books: Array.from(entries, ([id, { book, state }]) => ({
      id,
      title: book?.title ?? id,
      format: book?.format ?? null,
      language: book?.lang,
      sample: book?.sample,
      ...(book && book.format !== 'TXT' && !('blob' in book) && {
        author: book.author,
        publisher: book.publisher,
        year: book.year,
        grade: book.grade,
        subject: book.subject,
        source: book.source,
      }),
      ...state,
    })),
  };
}

export function downloadReadingExport(profile: Profile) {
  const archive = createReadingExport(profile);
  const data = new Blob([JSON.stringify(archive, null, 2) + '\n'], { type: 'application/json' });
  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'study-reader-' + archive.exportedAt.slice(0, 10) + '.json';
  link.hidden = true;
  try {
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}
