import { routeParams, appHref, assetHref } from '../paths';
import { lazy, Suspense, useEffect, useState } from 'react';
import { normalize, type Book, type CatalogBook, type LocalTextbook, type ImportedPdf, type TextBook } from '../data/books';
import { Dialog } from '../Dialog';
import { FavoriteButton, type FavoriteActions } from '../FavoriteButton';
import { Icon } from '../icons';
import { useReadingAnchor } from './useReadingAnchor';
import { MiniNotebook } from './MiniNotebook';
import { Bookmarks } from './Bookmarks';
import { PdfLoading } from './PdfLoading';
import { AnnotatedParagraph } from './AnnotatedParagraph';
import { ReaderFrame, LayoutPicker, Tool, type Layout } from './ReaderFrame';
import { FilterPicker } from './FilterPicker';
import { useContinuous } from './useContinuous';
import type { Translate } from '../i18n';
import type { Profile } from '../storage';

const PdfPages = lazy(() => import('./PdfPages'));

type ReaderProps = {
  book: Book; profile: Profile; t: Translate; resume: boolean;
  favorites: FavoriteActions;
  update: (patch: Partial<Profile>) => boolean;
};

type Popup = 'layout' | 'filter' | 'font' | 'more';

function FontPicker({profile, update, t}: Pick<ReaderProps, 'profile' | 'update' | 't'>) {
  return <div className="reader-popover reader-font">
    <label>{t('textSize')} · {profile.size} px
      <input type="range" min="16" max="32" value={profile.size} onChange={event => update({size:Number(event.target.value)})} />
    </label>
  </div>;
}

function focusQuote(id: string) {
  requestAnimationFrame(() => {
    const mark = document.getElementById(id);
    mark?.focus({preventScroll:true});
    mark?.scrollIntoView({block:'center'});
  });
}

function linkedSection() {
  const value = routeParams().get('position');
  return value !== null && /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : undefined;
}

function PdfReader({ book, profile, t, update, favorites }: ReaderProps & { book: LocalTextbook | ImportedPdf }) {
  const [fileUrl, setFileUrl] = useState('');
  const blob = 'blob' in book ? book.blob : undefined;
  const file = 'file' in book ? book.file : fileUrl;
  const [layout, setLayout] = useState<Layout>('singlePage');
  const [popup, setPopup] = useState<Popup | null>(null);
  const [info, setInfo] = useState(false);
  const {documentRef, capture} = useReadingAnchor();
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [target, setTarget] = useState(() => ({id: routeParams().get('annotation') ?? ''}));
  const [textOpen, setTextOpen] = useState(Boolean(target.id));
  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    setFileUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  const [notesVisible, setNotesVisible] = useState(false);
  const canUsePdfPages = location.protocol !== 'file:';
  const showPdfPages = canUsePdfPages;
  const noteKey = book.id + ':0';
  const [offlineState,setOfflineState] = useState<'idle'|'opening'|'saved'|'storageError'>('idle');
  useEffect(() => {
    if (!blob && file && 'caches' in window) void caches.open('study-local-pdf-v1').then(cache => cache.match(file))
      .then(response => { if (response) setOfflineState('saved'); }).catch(() => {});
  }, [blob, file]);
  async function saveOffline() {
    setOfflineState('opening');
    try {
      await navigator.serviceWorker.ready;
      const cache = await caches.open('study-local-pdf-v1');
      const assets: string[] = await (await fetch(assetHref('/pdf-assets.json'))).json();
      await Promise.all(assets.map(async path => {
        if (!await caches.match(path)) await cache.add(path);
      }));
      await cache.add(file);
      setOfflineState('saved');
    } catch { setOfflineState('storageError'); }
  }
  const embedded = navigator.pdfViewerEnabled !== false;
  const [destination, setDestination] = useState(linkedSection);
  const savedPage = destination ?? profile.pos[book.id];
  const page = Number.isInteger(savedPage) && savedPage >= 0 ? savedPage + 1 : 1;
  function jump(section: number, annotation?: string) {
    setBookmarksOpen(false);
    setNotesVisible(false);
    setTarget({id: annotation ?? ''});
    if (annotation) setTextOpen(true);
    setDestination(undefined);
    update({pos: {...profile.pos, [book.id]:section}});
    if (annotation) focusQuote(annotation);
  }
  const marked = Boolean(profile.marks[book.id + ':' + (page - 1)]);
  function togglePopup(next: Popup) {
    setNotesVisible(false);
    setPopup(popup === next ? null : next);
  }
  function openBookmarks() {
    setPopup(null);
    setBookmarksOpen(true);
  }
  return <ReaderFrame {...{book,t,favorites}} closePopup={() => setPopup(null)}
    tools={<>
      <div className="reader-bookmark-tool"><Tool icon="mark" label={t(marked ? 'removeBookmark' : 'addBookmark')} pressed={marked}
        onClick={() => update({marks:{...profile.marks,[book.id + ':' + (page - 1)]:!marked}})} /></div>
      <Tool icon="note" label={t('notebook')} pressed={notesVisible} onClick={() => { setPopup(null); setNotesVisible(!notesVisible); }} />
      {showPdfPages && <>
        <div className="reader-wide-tool"><Tool icon="layout" label={t('pageLayout')} pressed={popup === 'layout'} onClick={() => togglePopup('layout')} /></div>
        <div className="reader-wide-tool"><Tool icon="filter" label={t('preset')} pressed={popup === 'filter'} onClick={() => togglePopup('filter')} /></div>
      </>}
      <Tool icon="more" label={t('moreActions')} pressed={popup === 'more'} onClick={() => togglePopup('more')} />
    </>}
    popup={popup === 'layout' ? <LayoutPicker {...{layout,t}} choose={value => { setLayout(value); setTextOpen(false); setPopup(null); }} />
      : popup === 'filter' ? <FilterPicker {...{profile,t}} choose={preset => { update({preset}); setPopup(null); }} />
      : popup === 'font' && textOpen ? <FontPicker {...{profile,t}} update={patch => { capture(); return update(patch); }} /> : null}
    menu={popup === 'more' && <>
      <button className="button text-button reader-small-bookmark" onClick={() => {
        update({marks:{...profile.marks,[book.id + ':' + (page - 1)]:!marked}});
        setPopup(null);
      }}>{t(marked ? 'removeBookmark' : 'addBookmark')}</button>
      <button className="button text-button reader-narrow-action" onClick={() => setPopup('layout')}>{t('pageLayout')}</button>
      <button className="button text-button reader-narrow-action" onClick={() => setPopup('filter')}>{t('preset')}</button>
      <button className="button text-button" onClick={openBookmarks}>{t('bookmarks')}</button>
      {showPdfPages && <button className="button text-button" aria-pressed={textOpen} onClick={() => {
        setTextOpen(!textOpen); setPopup(null);
      }}>{t('pageText')}</button>}
      {textOpen && <button className="button text-button" onClick={() => setPopup('font')}>{t('textSize')}</button>}
      {showPdfPages && !textOpen && <button className="button text-button" aria-pressed={profile.darkPdf}
        onClick={() => { update({darkPdf:!profile.darkPdf}); setPopup(null); }}>{t('darkPdf')}</button>}
      <a className="button text-button" href={file || undefined} target="_blank" rel="noopener">{t('openPdf')}</a>
      <a className="button text-button" href={file || undefined} download={book.title}>{t('download')}</a>
      {'source' in book && <button className="button text-button" onClick={() => { setPopup(null); setInfo(true); }}>{t('bookInfo')}</button>}
    </>}>
    {showPdfPages ? <Suspense fallback={<div className="pdf-pages"><PdfLoading t={t} /></div>}>
      {file && <PdfPages book={book.id} {...{profile,update,target,textOpen,layout,documentRef,file,page,t}}
        dark={profile.darkPdf} lite={profile.lite} onPage={(number, scrolling) => {
          if (!scrolling) setTarget({id:''});
          setDestination(undefined);
          update({pos:{...profile.pos,[book.id]:number - 1}});
        }} />}
    </Suspense> : embedded
      ? <iframe className="pdf-frame" src={file + '#page=' + page + '&view=FitH'} title={book.title + ' · PDF'} />
      : <p className="empty-state">{t('viewerFallback')}</p>}
    {info && 'source' in book && <Dialog title={t('bookInfo')} t={t} onClose={() => setInfo(false)}>
      <p>{[t('grade', {grade:book.grade}), book.pages && t('pages', {count:book.pages}), book.year].filter(Boolean).join(' · ')}</p>
      {book.author && <p lang={book.lang}>{book.author.normalize('NFKC')}</p>}
      {book.sample && <p>{t('sample')}</p>}
      <p>{t('rights')}</p>
      <a className="button text-button" href={book.source} target="_blank" rel="noopener">{t('openSource')}<Icon name="external" /></a>
      {import.meta.env.PROD && 'caches' in window && 'serviceWorker' in navigator &&
        <button className="button" disabled={offlineState === 'saved' || offlineState === 'opening'} onClick={saveOffline}>
          {t(offlineState === 'idle' ? 'offlineCopy' : offlineState)}
        </button>}
    </Dialog>}
    {notesVisible && <MiniNotebook book={book.id} {...{profile,update,t,jump,noteKey}}
      title={section => t('pdfPageLabel', {number: section + 1})} noteLabel={t('bookNoteLabel')} close={() => setNotesVisible(false)} />}
    {bookmarksOpen && <Dialog title={t('bookmarks')} t={t} onClose={() => setBookmarksOpen(false)}>
      <Bookmarks book={book.id} {...{profile, update, t}} title={section => t('pdfPageLabel', {number: section + 1})}
        excerpt={section => profile.annotations.find(a => a.book === book.id && a.section === section)?.quote}
        jump={jump} />
    </Dialog>}
  </ReaderFrame>;
}

function ExternalTextbook({ book, t }: { book: CatalogBook; t: Translate }) {
  const sourcePresentation = {
    book: { action: 'openSource', hint: 'externalBookHint' },
    catalog: { action: 'openSourceCatalog', hint: 'sourceCatalogHint' },
    approval: { action: 'openApproval', hint: 'listedBookHint' },
  } as const;
  const { action, hint } = sourcePresentation[book.sourceKind];
  return <section className="panel external-textbook">
    <p className="book-availability">{t('externalPage')} · {t('grade', { grade: book.grade })}</p>
    <p lang={book.lang}>{book.subject}</p>
    {book.publisher && <p>{t('publisher')} <span lang={book.lang}>{book.publisher}</span></p>}
    {book.year && <p>{book.year}</p>}
    <p className="muted">{t(hint)}</p>
    <a className="button primary" href={book.source} target="_blank" rel="noopener">{t(action)}<Icon name="external" /></a>
  </section>;
}

function TextReader({ book, profile, t, update, resume, favorites }: ReaderProps & { book: TextBook }) {
  const [notesVisible, setNotesVisible] = useState(false);
  const [layout, setLayout] = useState<Layout>('singlePage');
  const [popup, setPopup] = useState<Popup | null>(null);
  const [destination, setDestination] = useState(linkedSection);
  const index = Math.max(0, Math.min(destination ?? profile.pos[book.id] ?? 0, book.chapters.length - 1));
  const noteKey = book.id + ':' + index;
  const [panel, setPanel] = useState<'contents' | 'searchText' | 'bookmark' | 'context' | null>(
    resume && (index > 0 || Boolean(profile.contexts[book.id])) ? 'context' : null);
  const [query, setQuery] = useState('');
  const {documentRef, capture} = useReadingAnchor();
  const continuous = layout === 'continuous';
  const {viewport,track} = useContinuous(continuous, index, next => {
    setDestination(undefined);
    update({pos:{...profile.pos,[book.id]:next}});
  });
  const previous = index > 0 ? index - 1 : null;
  const chapterTitle = (i: number) => book.chapters[i]?.[0] || t('section', { number: i + 1 });
  const lastContext = profile.contexts[book.id];
  const previousExcerpt = previous === null ? '' : (book.chapters[previous].slice(1).join(' ') || book.chapters[previous][0]).slice(-240);
  const contextIndex = lastContext?.index ?? previous;
  const contextExcerpt = lastContext?.quote ?? previousExcerpt;

  function excerptAt(section: number) {
    const chapter = book.chapters[section];
    const text = chapter.slice(1).join(' ').trim() || chapter[0] || '';
    return { index: section, quote: text.slice(-240) };
  }

  useEffect(() => {
    if (!lastContext) update({ contexts: { ...profile.contexts, [book.id]: excerptAt(index) } });
  }, [book.id, index, lastContext, profile.contexts, update]);

  function goTo(i: number, keepContext = false) {
    setDestination(undefined);
    setPanel(null);
    update({
      pos: { ...profile.pos, [book.id]: i },
      ...(!keepContext && { contexts: { ...profile.contexts, [book.id]: excerptAt(index) } }),
    });
    if (!continuous && viewport.current) viewport.current.scrollTop = 0;
  }

  function showSearch() {
    setQuery('');
    setPanel('searchText');
  }

  function jump(section: number, annotation?: string) {
    setNotesVisible(false);
    goTo(section);
    if (annotation) focusQuote(annotation);
  }
  const marked = Boolean(profile.marks[noteKey]);
  const matching = panel === 'searchText' && query.trim()
    ? book.chapters.flatMap((chapter, section) => {
      const text = chapter.join(' ').trim();
      const match = normalize(text, profile.locale).indexOf(normalize(query, profile.locale));
      return match < 0 ? [] : [{ section, excerpt: text.slice(Math.max(0, match - 28), match + 85) }];
    }) : [];

  function togglePopup(next: Popup) {
    setNotesVisible(false);
    setPopup(popup === next ? null : next);
  }
  return <ReaderFrame {...{book,t,favorites}} closePopup={() => setPopup(null)}
    tools={<>
      <div className="reader-bookmark-tool"><Tool icon="mark" label={t(marked ? 'removeBookmark' : 'addBookmark')} pressed={marked}
        onClick={() => update({marks:{...profile.marks,[noteKey]:!marked}})} /></div>
      <Tool icon="note" label={t('notebook')} pressed={notesVisible} onClick={() => { setPopup(null); setNotesVisible(!notesVisible); }} />
      <div className="reader-wide-tool"><Tool icon="layout" label={t('pageLayout')} pressed={popup === 'layout'} onClick={() => togglePopup('layout')} /></div>
      <div className="reader-wide-tool"><Tool icon="filter" label={t('preset')} pressed={popup === 'filter'} onClick={() => togglePopup('filter')} /></div>
      <Tool icon="more" label={t('moreActions')} pressed={popup === 'more'} onClick={() => togglePopup('more')} />
    </>}
    popup={popup === 'layout' ? <LayoutPicker {...{layout,t}} choose={value => { setLayout(value); setPopup(null); }} />
      : popup === 'filter' ? <FilterPicker {...{profile,t}} choose={preset => { update({preset}); setPopup(null); }} />
      : popup === 'font' ? <FontPicker {...{profile,t}} update={patch => { capture(); return update(patch); }} /> : null}
    menu={popup === 'more' && <>
      <button className="button text-button reader-small-bookmark" onClick={() => {
        update({marks:{...profile.marks,[noteKey]:!marked}});
        setPopup(null);
      }}>{t(marked ? 'removeBookmark' : 'addBookmark')}</button>
      <button className="button text-button reader-narrow-action" onClick={() => setPopup('layout')}>{t('pageLayout')}</button>
      <button className="button text-button reader-narrow-action" onClick={() => setPopup('filter')}>{t('preset')}</button>
      <button className="button text-button" onClick={() => { setPopup(null); setPanel('contents'); }}>{t('contents')}</button>
      <button className="button text-button" onClick={() => { setPopup(null); showSearch(); }}>{t('searchText')}</button>
      <button className="button text-button" onClick={() => { setPopup(null); setPanel('bookmark'); }}>{t('bookmarks')}</button>
      <button className="button text-button" onClick={() => setPopup('font')}>{t('textSize')}</button>
      {contextIndex !== null && <button className="button text-button" onClick={() => { setPopup(null); setPanel('context'); }}>{t('context')}</button>}
    </>}>
    <div ref={viewport} className="reader-viewport text-viewport" data-reading-scroll="" data-layout={layout} onScroll={track}>
      {(continuous ? book.chapters.map((_, i) => i) : [index]).map(section => <article
        key={section} ref={section === index ? documentRef : undefined} id={section === index ? 'chapter' : undefined}
        data-reading-page={section} data-preset={profile.preset} className="text-document" lang={book.lang}
        style={{fontSize:profile.size,lineHeight:profile.leading,maxWidth:layout === 'fitWidth' ? undefined : profile.width + 'ch'}}>
        <h2>{chapterTitle(section)}</h2>
        {book.sample && <p className="sample-label">{t('sample')}</p>}
        <p className="selection-hint">{t('highlightHint')}</p>
        {book.chapters[section].slice(1).map((paragraph, i) => <AnnotatedParagraph key={i}
          text={paragraph} book={book.id} section={section} paragraph={i} {...{profile,update,t}} />)}
        {book.id === 'bio' && !profile.lite && <img className="reader-illustration" src={assetHref('/leaf.webp')} alt="" />}
      </article>)}
    </div>
    <footer className="pagination reader-pagination">
      <button className="icon-button" aria-label={t('previous')} title={t('previous')} disabled={previous === null} onClick={() => goTo(index - 1)}><Icon name="left" /></button>
      <span className="reader-page-count" aria-live="polite">{t('sectionProgress', {number:index + 1,count:book.chapters.length})}</span>
      <button className="icon-button" aria-label={t('next')} title={t('next')} disabled={index + 1 >= book.chapters.length} onClick={() => goTo(index + 1)}><Icon name="right" /></button>
    </footer>
    {notesVisible && <MiniNotebook book={book.id} {...{profile,update,t,jump,noteKey}}
      title={chapterTitle} noteLabel={t('noteLabel')} close={() => setNotesVisible(false)} />}
    {panel && <Dialog title={t(panel === 'bookmark' ? 'bookmarks' : panel)} t={t} onClose={() => setPanel(null)}>
      {panel === 'contents' && <div className="jump-list">{book.chapters.map((_, i) => (
        <button className="button" key={i} onClick={() => goTo(i)} aria-current={i === index ? 'location' : undefined}>{chapterTitle(i)}</button>
      ))}</div>}
      {panel === 'searchText' && <>
        <label>{t('searchText')}<input type="search" autoFocus value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        <div className="jump-list">{matching.map(({ section, excerpt }) => (
          <button className="button" key={section} onClick={() => goTo(section)}>{chapterTitle(section)} · {excerpt}</button>
        ))}</div>
        {query.trim() && !matching.length && <p role="status">{t('noResults')}</p>}
      </>}
      {panel === 'bookmark' && <Bookmarks book={book.id} {...{profile,update,t}} title={chapterTitle}
        excerpt={section => book.chapters[section]?.slice(1).join(' ')}
        jump={jump} />}
      {panel === 'context' && contextIndex !== null && <>
        <p className="muted">{t('contextExcerpt')}</p><blockquote>{contextExcerpt}</blockquote>
        {profile.notes[book.id + ':' + contextIndex] && <p>{profile.notes[book.id + ':' + contextIndex]}</p>}
        <button className="button primary" onClick={() => goTo(contextIndex, true)}>{t('returnToExcerpt')}<Icon name="arrow" /></button>
      </>}
    </Dialog>}
  </ReaderFrame>;
}

export default function Reader(props: ReaderProps) {
  const { book, update, profile, t, favorites } = props;
  useEffect(() => {
    if (book.format !== 'online' && profile.last !== book.id) update({ last: book.id });
  }, [book.format, book.id, profile.last, update]);

  if (book.format === 'PDF') return <PdfReader {...props} book={book} />;
  if (book.format === 'TXT') return <TextReader {...props} book={book} />;
  return <>
    <header className="reader-heading">
      <a className="icon-button" href={appHref('/catalog')} aria-label={t('catalog')}><Icon name="back" /></a>
      <div className="reader-title"><h1 className="page-title" lang={book.lang}>{book.title}</h1>
        {book.author && <p className="muted" lang={book.lang}>{book.author.normalize('NFKC')}</p>}
      </div>
      <FavoriteButton id={book.id} title={book.title} {...{favorites,t}} />
    </header>
    <ExternalTextbook book={book} t={t} />
  </>;
}
