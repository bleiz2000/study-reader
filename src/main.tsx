import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { Catalog, initialCatalogFilters, Library } from './Library';
import { ImportDialog } from './ImportDialog';
import { Notebook } from './Notebook';
import { Settings } from './Settings';
import { Icon } from './icons';
import { translate } from './i18n';
import { findBook, pilotGrade, type Book, type ImportedBook } from './data/books';
import { appHref, assetHref, readRoute } from './paths';
import { loadProfile, normalizeProfile, saveProfile, type Profile } from './storage';
import './style.css';

const Reader = lazy(() => import('./reader/Reader'));
const destinations = [
  { path: '/library', label: 'library', icon: 'book' },
  { path: '/catalog', label: 'catalog', icon: 'grid' },
  { path: '/notebook', label: 'notebook', icon: 'mark' },
  { path: '/settings', label: 'settings', icon: 'settings' },
] as const;

function routeBookId(path: string) {
  try {
    return decodeURIComponent(path.slice('/reader/'.length));
  } catch {
    return '';
  }
}

const pendingKey = 'study-reader.pending-edits';
function App({ initial }: { initial: Awaited<ReturnType<typeof loadProfile>> }) {
  const [profile, setProfile] = useState(initial.profile);
  const profileRef = useRef(initial.profile);
  const [storageError, setStorageError] = useState(false);
  const [route, setRoute] = useState(readRoute);
  const [catalogFilters, setCatalogFilters] = useState(initialCatalogFilters);
  const [importOpen, setImportOpen] = useState(false);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false);
  const main = useRef<HTMLElement>(null);
  const listScroll = useRef(new Map<string, number>());
  const t = translate(profile.locale);
  const effectiveTheme = profile.theme === 'system' ? (systemDark ? 'dark' : 'light') : profile.theme;

  const update = useCallback((patch: Partial<Profile>) => {
    if (initial.storageError) return false;
    const next = { ...profileRef.current, ...patch };
    profileRef.current = next;
    setProfile(next);
    // Keep small editing transactions recoverable if the tab reloads before IndexedDB commits.
    let journal = '';
    try {
      if (!patch.imports) {
        const pending = JSON.parse(sessionStorage.getItem(pendingKey) ?? '{}');
        journal = JSON.stringify({...pending,...patch});
        sessionStorage.setItem(pendingKey,journal);
      }
    } catch { /* IndexedDB still receives the edit when session storage is full. */ }
    const write = saveProfile(next);
    void write.then(() => {
      try {
        if (journal && sessionStorage.getItem(pendingKey) === journal) sessionStorage.removeItem(pendingKey);
      } catch { /* Session storage is optional. */ }
    }, () => {});
    void write.then(() => setStorageError(false), () => setStorageError(true));
    return true;
  }, [initial.storageError]);

  useLayoutEffect(() => {
    document.documentElement.lang = profile.locale;
    document.documentElement.dataset.theme = effectiveTheme;
    document.documentElement.dataset.lite = String(profile.lite);
  }, [profile.locale, effectiveTheme, profile.lite]);

  useLayoutEffect(() => {
    main.current?.scrollTo(0, listScroll.current.get(route.path) ?? 0);
  }, [route.path, route.query]);

  useEffect(() => {
    const onPop = () => { setRoute(readRoute()); setImportOpen(false); };
    const onConnection = () => setOnline(navigator.onLine);
    const colorScheme = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onColorScheme = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    window.addEventListener('popstate', onPop);
    window.addEventListener('online', onConnection);
    window.addEventListener('offline', onConnection);
    if (colorScheme?.addEventListener) colorScheme.addEventListener('change', onColorScheme);
    else colorScheme?.addListener(onColorScheme);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('online', onConnection);
      window.removeEventListener('offline', onConnection);
      if (colorScheme?.removeEventListener) colorScheme.removeEventListener('change', onColorScheme);
      else colorScheme?.removeListener(onColorScheme);
    };
  }, []);

  function navigate(url: string) {
    if (location.href !== new URL(appHref(url), location.href).href) history.pushState(null, '', appHref(url));
    else main.current?.scrollTo(0, 0);
    setRoute(readRoute());
    setImportOpen(false);
    requestAnimationFrame(() => main.current?.focus({ preventScroll: true }));
  }

  function handleNavigation(event: MouseEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element).closest('a[href]');
    const rawHref = link?.getAttribute('href');
    const hashPrefix = import.meta.env.BASE_URL + '#';
    const href = rawHref?.startsWith(hashPrefix) ? rawHref.slice(hashPrefix.length) : rawHref;
    if (!href || !/^\/(?:library|catalog|notebook|settings|reader\/[^/]+)(?:\?.*)?$/.test(href)) return;
    event.preventDefault();
    navigate(href);
  }

  async function addFile(book: ImportedBook) {
    if (initial.storageError) return false;
    try {
      const next = { ...profileRef.current, imports: [...profileRef.current.imports, book], last: book.id };
      await saveProfile(next, [book]);
      update({ imports: [...profileRef.current.imports, book], last: book.id });
    } catch {
      return false;
    }
    navigate('/reader/' + encodeURIComponent(book.id));
    return true;
  }

  function toggleFavorite(id: string) {
    const saved = profileRef.current.favorites;
    update({ favorites: saved.includes(id) ? saved.filter((key) => key !== id) : [id, ...saved] });
  }

  const favorites = { ids: new Set(profile.favorites), toggle: toggleFavorite };
  const favoriteBooks = [...favorites.ids].flatMap((id) => {
    const entry = findBook(id, profile.imports);
    return entry ? [entry] : [];
  });
  const readerRoute = route.path.startsWith('/reader/');
  const book = readerRoute ? findBook(routeBookId(route.path), profile.imports) : undefined;
  const active = destinations.find(({ path }) => path === route.path) ?? destinations[0];
  const personal = Array.from(new Set([...profile.imports.map(({ id }) => id), ...profile.shelf])).flatMap((id): Book[] => {
    const entry = findBook(id, profile.imports);
    return entry && (entry.format === 'TXT' || 'blob' in entry) ? [entry] : [];
  });
  const nextTheme = effectiveTheme === 'light' ? 'dark' : 'light';
  const openImport = () => setImportOpen(true);

  function nav(mobile = false) {
    return destinations.map(({ path, label, icon }) => <a key={path} href={appHref(path)} aria-current={active.path === path ? 'page' : undefined}
      aria-label={mobile ? t(label) : undefined}>
      <Icon name={icon} /><span>{t(mobile && label === 'settings' ? 'settingsShort' : label)}</span>
    </a>);
  }

  return <div className="app" onClick={handleNavigation}>
    <a className="skip" href="#main-content" onClick={event => { event.preventDefault(); main.current?.focus(); }}>{t('skip')}</a>
    <aside className="sidebar">
      <a className="brand" href={appHref('/library')}><Icon name="book" /><span>Study Reader</span></a>
      <nav className="desktop-nav" aria-label={t('navigation')}>{nav()}</nav>
      <button className="button sidebar-import" onClick={openImport}><Icon name="plus" />{t('importFile')}</button>
    </aside>
    <div className="app-body">
      <header className="topbar">
        <a className="brand mobile-brand" href={appHref('/library')}><Icon name="book" /><span>Study Reader</span></a>
        <div className="breadcrumb"><Icon name={active.icon} />{t(active.label)}
          {!readerRoute && active.label === 'library' && <><Icon name="right" /><span>{t('grade', { grade: pilotGrade })}</span></>}
        </div>
        <div className="topbar-actions">
          <button className="icon-button mobile-import" aria-label={t('importFile')} onClick={openImport}><Icon name="plus" /></button>
          <button className="button theme-toggle" aria-label={t('theme') + ' · ' + t(nextTheme)} onClick={() => update({ theme: nextTheme })}>
            <Icon name={effectiveTheme === 'light' ? 'sun' : 'moon'} /><span>{t(profile.theme)}</span>
          </button>
        </div>
      </header>
      <main id="main-content" ref={main} tabIndex={-1} className={readerRoute ? 'content reader-content' : 'content'}
        onScroll={(event) => {
          if (route.path === '/library' || route.path === '/catalog') {
            listScroll.current.set(route.path, event.currentTarget.scrollTop);
          }
        }}>
        {(initial.storageError || storageError || !online) && <p className="notice" role="status">
          {initial.storageError ? t('profileError') : storageError ? t('storageError') : t('offline')}
        </p>}
        {readerRoute
          ? (book ? <Suspense fallback={<p role="status">{t('opening')}</p>}>
            <Reader key={book.id + route.query} book={book} profile={profile} t={t} update={update}
              favorites={favorites} resume={new URLSearchParams(route.query).has('resume')} />
          </Suspense> : <section className="panel empty-state"><h1>{t('noBook')}</h1><p>{t('noBookHint')}</p>
            <button className="button primary" onClick={openImport}>{t('importFile')}</button>
            <a className="button" href={appHref('/library')}>{t('library')}</a>
          </section>)
          : route.path === '/catalog' ? <Catalog t={t} locale={profile.locale} filters={catalogFilters}
            updateFilters={setCatalogFilters} favorites={favorites} hidden={profile.hideCatalogList}
            toggleList={() => update({ hideCatalogList: !profile.hideCatalogList })}
            visibility={{ open: !profile.hideCatalogSources, onChange: (open) => update({ hideCatalogSources: !open }) }} />
          : route.path === '/notebook' ? <Notebook {...{profile,t}} jump={(a, edit) => {
              update({pos: {...profile.pos, [a.book]: a.section}});
              navigate('/reader/' + encodeURIComponent(a.book) + '?position=' + a.section + (a.end ? '&annotation=' + encodeURIComponent(a.id) : '') + (edit ? '&edit=1' : ''));
            }} />
          : route.path === '/settings' ? <Settings profile={profile} profileReadable={!initial.storageError} update={update} t={t} />
          : <Library t={t} profile={profile} personal={personal} favoriteBooks={favoriteBooks} favorites={favorites}
            onImport={openImport} toggleList={() => update({ hideLibraryList: !profile.hideLibraryList })} update={update} />}
      </main>
    </div>
    <nav className="mobile-nav" aria-label={t('navigation')}>{nav(true)}</nav>
    {importOpen && <ImportDialog t={t} onClose={() => setImportOpen(false)} onImport={addFile} />}
  </div>;
}

const root = createRoot(document.getElementById('root')!);
document.documentElement.lang = 'ru';
root.render(<p className="startup" role="status" aria-live="polite">{translate('ru')('starting')}</p>);

async function start() {
  const initial = await loadProfile();
  try {
    let journal: string | null = null;
    try { journal = sessionStorage.getItem(pendingKey); } catch { /* Optional reload journal. */ }
    if (journal && !initial.storageError) {
      const recovered = normalizeProfile({...initial.profile,...JSON.parse(journal)});
      if (recovered.storageError) throw new Error('Invalid pending edits');
      await saveProfile(recovered.profile);
      initial.profile = recovered.profile;
      sessionStorage.removeItem(pendingKey);
    }
  } catch { initial.storageError = true; }
  root.render(<App initial={initial} />);
}

void start();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register(assetHref('/sw.js')).catch(() => {});
}
