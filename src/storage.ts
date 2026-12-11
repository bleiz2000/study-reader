import type { ImportedBook } from './data/books';

export const locales = ['ru', 'en', 'hy-AM'] as const;
export type Locale = (typeof locales)[number];
export type Theme = 'system' | 'light' | 'dark';

const presets = ['original', 'light', 'dark', 'paper', 'mono', 'colorPaper', 'comic'] as const;
const oldPresets = ['Оригинал', 'Светлый', 'Тёмный', 'Бумага', 'Чёрно-белый', 'Цветная бумага', 'Комикс'];
export { presets };

export const readingDefaults = { size: 18, leading: 1.6, width: 65, preset: 'original' as (typeof presets)[number] };
export type ReadingContext = { index: number; quote: string };

export const colors = ['amber', 'mint', 'sky', 'rose'] as const;
export type Annotation = { bookmark?: boolean; id: string; book: string; section: number; paragraph: number; start: number; end: number; quote: string; note: string; color: typeof colors[number] };
export type Profile = typeof readingDefaults & {
  locale: Locale;
  theme: Theme;
  lite: boolean;
  darkPdf: boolean;
  imports: ImportedBook[];
  last: string;
  pos: Record<string, number>;
  annotations: Annotation[];
  marks: Record<string, boolean>;
  notes: Record<string, string>;
  contexts: Record<string, ReadingContext>;
  shelf: string[];
  favorites: string[];
  hideLibraryList: boolean;
  hideCatalogList: boolean;
  hideLibrarySources: boolean;
  hideCatalogSources: boolean;
  hideFavoriteSources: boolean;
};

export const profileKey = 'study-reader.v1';
const databaseName = 'study-reader';
const databaseVersion = 1;
const stateStore = 'state';
const booksStore = 'books';

const defaults: Profile = {
  ...readingDefaults,
  locale: 'ru',
  theme: 'light',
  lite: false,
  darkPdf: false,
  imports: [],
  last: '',
  pos: {},
  annotations: [],
  marks: {},
  notes: {},
  contexts: {},
  shelf: [],
  favorites: [],
  hideLibraryList: false,
  hideCatalogList: false,
  hideLibrarySources: false,
  hideCatalogSources: false,
  hideFavoriteSources: false,
};

type StoredState = {
  id: 'current';
  schemaVersion: number;
  profile: Omit<Profile, 'imports'>;
  importOrder: string[];
};

export function normalizeProfile(value: unknown): { profile: Profile; storageError: boolean } {
  try {
    const stored = value as Partial<Profile> | null;
    if (stored == null) return { profile: defaults, storageError: false };
    if (!stored || typeof stored !== 'object' || Array.isArray(stored) ||
      (stored.shelf !== undefined && !Array.isArray(stored.shelf)) ||
      (stored.imports !== undefined && (!Array.isArray(stored.imports) || stored.imports.some(
        (book) => !book || typeof book.id !== 'string' || typeof book.title !== 'string' ||
          (book.format === 'PDF' ? !('blob' in book && book.blob instanceof Blob) :
            !Array.isArray(book.chapters) || !book.chapters.length ||
            book.chapters.some((chapter) => !Array.isArray(chapter) || chapter.some((part) => typeof part !== 'string'))),
      ))) ||
      [stored.pos, stored.marks, stored.notes].some(
        (table) => table !== undefined && (!table || typeof table !== 'object' || Array.isArray(table)),
      )) {
      return { profile: defaults, storageError: true };
    }
    if (stored.contexts !== undefined && (!stored.contexts || typeof stored.contexts !== 'object' ||
      Array.isArray(stored.contexts) || Object.values(stored.contexts).some(
        (context) => !context || typeof context !== 'object' || !Number.isSafeInteger(context.index) ||
          context.index < 0 || typeof context.quote !== 'string',
      ))) return { profile: defaults, storageError: true };
    if (stored.annotations !== undefined && (!Array.isArray(stored.annotations) || stored.annotations.some(a =>
      !a || typeof a.id !== 'string' || typeof a.book !== 'string' || typeof a.quote !== 'string' ||
      typeof a.note !== 'string' || !colors.includes(a.color) || ![a.section,a.paragraph,a.start,a.end].every(n => Number.isSafeInteger(n) && n >= 0) ||
      a.end <= a.start))) return {profile: defaults, storageError: true};
    const oldPreset = presets[oldPresets.indexOf(stored.preset ?? '')];
    const preset = stored.preset && presets.includes(stored.preset) ? stored.preset : oldPreset;
    return {
      profile: {
        ...defaults,
        ...stored,
        favorites: Array.isArray(stored.favorites) ? stored.favorites.filter((id) => typeof id === 'string') : [],
        darkPdf: stored.darkPdf === true,
        hideLibraryList: stored.hideLibraryList === true,
        hideCatalogList: stored.hideCatalogList === true,
        hideLibrarySources: stored.hideLibrarySources === true,
        hideCatalogSources: stored.hideCatalogSources === true,
        hideFavoriteSources: stored.hideFavoriteSources === true,
        preset: preset ?? defaults.preset,
        theme: stored.theme === 'dark' || stored.theme === 'system' ? stored.theme : 'light',
        locale: locales.includes(stored.locale ?? defaults.locale) ? stored.locale ?? defaults.locale : defaults.locale,
        imports: (stored.imports ?? []).map((book) => (book.format === 'PDF' ? book : { ...book, format: 'TXT' })),
      },
      storageError: false,
    };
  } catch {
    return { profile: defaults, storageError: true };
  }
}

function readLegacyProfile(): { profile: Profile; storageError: boolean } {
  try {
    const raw = localStorage.getItem(profileKey);
    return raw ? normalizeProfile(JSON.parse(raw)) : { profile: defaults, storageError: false };
  } catch {
    return { profile: defaults, storageError: true };
  }
}

function requestResult<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function transactionDone(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB transaction aborted'));
    transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB transaction failed'));
  });
}

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(databaseName, databaseVersion);
    } catch (error) {
      reject(error);
      return;
    }
    let settled = false;
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(stateStore)) database.createObjectStore(stateStore, { keyPath: 'id' });
      if (!database.objectStoreNames.contains(booksStore)) database.createObjectStore(booksStore, { keyPath: 'id' });
    };
    request.onblocked = () => {
      settled = true;
      reject(new Error('IndexedDB upgrade is blocked'));
    };
    request.onerror = () => {
      settled = true;
      reject(request.error ?? new Error('IndexedDB could not be opened'));
    };
    request.onsuccess = () => {
      if (settled) {
        request.result.close();
        return;
      }
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
  });
}

function splitProfile(profile: Profile): StoredState {
  const state = Object.fromEntries(Object.entries(profile).filter(([key]) => key !== 'imports')) as Omit<Profile, 'imports'>;
  return { id: 'current', schemaVersion: databaseVersion, profile: state, importOrder: profile.imports.map(({ id }) => id) };
}

async function readDatabaseProfile(database: IDBDatabase) {
  const transaction = database.transaction([stateStore, booksStore], 'readonly');
  const done = transactionDone(transaction);
  const stateRequest = requestResult(transaction.objectStore(stateStore).get('current') as IDBRequest<StoredState | undefined>);
  const booksRequest = requestResult(transaction.objectStore(booksStore).getAll() as IDBRequest<ImportedBook[]>);
  const [state, imports] = await Promise.all([stateRequest, booksRequest]);
  await done;
  if (!state) return undefined;
  if (state.schemaVersion !== databaseVersion || !state.profile || typeof state.profile !== 'object' ||
    !Array.isArray(state.importOrder) || state.importOrder.some((id) => typeof id !== 'string')) {
    throw new Error('Unsupported Study Reader storage schema');
  }
  const byId = new Map(imports.map((book) => [book.id, book]));
  const orderedImports = state.importOrder.flatMap((id) => {
    const book = byId.get(id);
    return book ? [book] : [];
  });
  for (const book of imports) if (!state.importOrder.includes(book.id)) orderedImports.push(book);
  return normalizeProfile({ ...state.profile, imports: orderedImports });
}

async function writeProfile(database: IDBDatabase, profile: Profile, addedBooks: ImportedBook[] = []) {
  const transaction = database.transaction([stateStore, booksStore], 'readwrite');
  const done = transactionDone(transaction);
  transaction.objectStore(stateStore).put(splitProfile(profile));
  const books = transaction.objectStore(booksStore);
  for (const book of addedBooks) books.put(book);
  await done;
}

let activeDatabase: IDBDatabase | undefined;

export async function loadProfile(): Promise<{ profile: Profile; storageError: boolean }> {
  let database: IDBDatabase | undefined;
  try {
    database = await openDatabase();
    const saved = await readDatabaseProfile(database);
    if (saved) {
      if (!saved.storageError) {
        try { localStorage.removeItem(profileKey); } catch { /* The IndexedDB copy is authoritative. */ }
      }
      return saved;
    }

    const legacy = readLegacyProfile();
    if (legacy.storageError) return legacy;
    await writeProfile(database, legacy.profile, legacy.profile.imports);
    const verified = await readDatabaseProfile(database);
    if (!verified || verified.storageError || JSON.stringify(verified.profile) !== JSON.stringify(legacy.profile)) {
      throw new Error('IndexedDB migration verification failed');
    }
    // Keep the legacy copy until the IndexedDB transaction has committed and read back correctly.
    try { localStorage.removeItem(profileKey); } catch { /* IndexedDB is now the verified copy. */ }
    return legacy;
  } catch {
    const legacy = readLegacyProfile();
    return { profile: legacy.profile, storageError: true };
  } finally {
    activeDatabase = database;
    if (database) database.onversionchange = () => {
      database?.close();
      activeDatabase = undefined;
    };
  }
}

export async function saveProfile(profile: Profile, addedBooks: ImportedBook[] = []) {
  if (activeDatabase) return writeProfile(activeDatabase, profile, addedBooks);
  const database = await openDatabase();
  try {
    await writeProfile(database, profile, addedBooks);
  } finally {
    database.close();
  }
}
