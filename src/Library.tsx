import { appHref } from './paths';
import { useId, useRef, useState, type ReactNode } from 'react';
import { BookCover } from './BookCover';
import { FavoriteButton, type FavoriteActions } from './FavoriteButton';
import { featuredTextbook, findBook, grade12Books, grades, normalize, pilotGrade, textbooks, type Book, type CatalogBook } from './data/books';
import { compareSubjects, groupEditions, groupTextbooks } from './data/catalogOrder';
import { Icon } from './icons';
import type { Translate } from './i18n';
import type { Locale, Profile } from './storage';

export function editionLine(book: CatalogBook) {
  return [book.author, book.publisher, book.year].filter(Boolean).join(' · ').normalize('NFKC');
}

type BookRowProps = { book: Book; t: Translate; favorites: FavoriteActions };

function BookRow({ book, t, favorites, editionControl }: BookRowProps & { editionControl?: ReactNode }) {
  if (book.format === 'online') return <div className="book-line">
    <a className="source-link" href={book.source} target="_blank" rel="noopener">
      <span className="book-row-copy">
        <strong lang={book.lang}>{book.title}</strong>
        <span className="muted" lang={book.lang}>{editionLine(book)}</span>
        <span className="book-availability">{t('grade', { grade: book.grade })} · {
          t(book.sourceKind === 'approval' ? 'approvalPage' : book.sourceKind === 'catalog' ? 'catalogPage' : 'externalPage')
        }</span>
      </span>
      <Icon name="external" />
    </a>
    {editionControl}
    <FavoriteButton id={book.id} title={book.title} {...{ favorites, t }} />
  </div>;

  return <div className="book-line">
    <a className="book-row" href={appHref('/reader/' + encodeURIComponent(book.id))}>
      {book.format !== 'TXT' && !('blob' in book) ? <BookCover book={book} />
        : book.format === 'TXT' && book.cover ? <img width="36" height="54" src={book.cover} alt="" loading="lazy" />
        : <span className="book-placeholder"><Icon name="book" /></span>}
      <span className="book-row-copy">
        <strong lang={book.lang}>{book.title}</strong>
        {book.format === 'TXT' || 'blob' in book
          ? <span className="muted">{book.sample ? t('sample') : book.format}</span>
          : <span className="book-row-meta">
            <span className="muted" title={editionLine(book)} lang={book.lang}>{editionLine(book)}</span>
            <span className="book-availability">{t('grade', { grade: book.grade })} · PDF{book.sample && ' · ' + t('sample')}</span>
          </span>}
      </span>
      <span className="row-action" aria-hidden="true"><Icon name="right" /></span>
    </a>
    {editionControl}
    <FavoriteButton id={book.id} title={book.title} {...{ favorites, t }} />
  </div>;
}

function Disclosure({ id, open, children }: { id: string; open: boolean; children: ReactNode }) {
  return <div id={id} className="disclosure" data-open={open} {...(!open ? { inert: '' } : {})}>
    <div className="disclosure-content">{children}</div>
  </div>;
}

function DisclosureArrow() {
  return <span className="disclosure-arrow" aria-hidden="true"><Icon name="down" /></span>;
}

function EditionRow({ book, alternatives, t, favorites }: BookRowProps & { alternatives: CatalogBook[] }) {
  const [expanded, setExpanded] = useState(false);
  const editionsId = useId();
  const label = expanded ? t('hideEditions') : t('otherEditions', { count: alternatives.length });
  return <li>
    <BookRow {...{ book, t, favorites }} editionControl={alternatives.length > 0 &&
      <button type="button" className="editions-toggle" aria-controls={editionsId} aria-expanded={expanded}
        aria-label={label} title={label} onClick={() => setExpanded((open) => !open)}>
        <span>+{alternatives.length}</span><DisclosureArrow />
      </button>} />
    {alternatives.length > 0 && <Disclosure id={editionsId} open={expanded}>
      <ul className="other-editions">
        {alternatives.map((entry) => <li key={entry.id}><BookRow book={entry} {...{ t, favorites }} /></li>)}
      </ul>
    </Disclosure>}
  </li>;
}

type SourceVisibility = { open: boolean; onChange: (open: boolean) => boolean };

function Sources({ t, heading: Heading, children, visibility }: {
  t: Translate; heading: 'h2' | 'h3' | 'h4'; children: ReactNode; visibility: SourceVisibility;
}) {
  const sourcesId = useId();
  return <div className="source-disclosure">
    <Heading className="source-title">
      <button type="button" className="source-toggle" aria-controls={sourcesId} aria-expanded={visibility.open}
        onClick={() => visibility.onChange(!visibility.open)}>
        {t('sources')}
        <span className="source-toggle-icon" aria-hidden="true" />
      </button>
    </Heading>
    <Disclosure id={sourcesId} open={visibility.open}>
      <p className="muted source-hint">{t('sourcesHint')}</p>
      <ul className="book-list source-list">{children}</ul>
    </Disclosure>
  </div>;
}

function CatalogEntries({ books, t, favorites, heading: Heading, visibility }: {
  books: CatalogBook[]; t: Translate; favorites: FavoriteActions; heading: 'h2' | 'h3';
  visibility: SourceVisibility;
}) {
  const localBooks = books.filter((book) => book.format === 'PDF');
  const sources = groupTextbooks(books.filter((book) => book.format === 'online'))
    .flatMap(({ books: entries }) => groupEditions(entries));
  return <div className="catalog-list grouped-books">
    {localBooks.length > 0 && <section>
      <Heading className="subject-heading">{t('availableBooks')}</Heading>
      <ul className="book-list">{localBooks.map((book) => <li key={book.id}><BookRow {...{ book, t, favorites }} /></li>)}</ul>
    </section>}
    {sources.length > 0 && <Sources t={t} heading={Heading} visibility={visibility}>
      {sources.map(({ book, alternatives }) => (
        <EditionRow key={book.id} {...{ book, alternatives, t, favorites }} />
      ))}
    </Sources>}
  </div>;
}

function ListToggle({ hidden, id, t, onClick }: { hidden: boolean; id: string; t: Translate; onClick: () => void }) {
  return <button type="button" className="button text-button list-toggle" aria-expanded={!hidden}
    aria-controls={id} onClick={onClick}>
    {t(hidden ? 'showBookList' : 'hideBookList')}<DisclosureArrow />
  </button>;
}

export function Library({ t, profile, personal, favoriteBooks, favorites, onImport, toggleList, update }: {
  t: Translate; profile: Profile; personal: Book[]; favoriteBooks: Book[]; favorites: FavoriteActions;
  onImport: () => void; toggleList: () => void; update: (patch: Partial<Profile>) => boolean;
}) {
  const lastBook = findBook(profile.last, profile.imports);
  const featured = lastBook && lastBook.format !== 'online' ? lastBook : featuredTextbook;
  const pilotBook = featured?.id === featuredTextbook?.id;
  const imports = personal.filter((book) => !favorites.ids.has(book.id));
  const favoriteFiles = favoriteBooks.filter((book) => book.format !== 'online');
  const favoriteSources = favoriteBooks.filter((book) => book.format === 'online');
  return <>
    <h1 className="page-title">{t('grade', { grade: pilotGrade })}</h1>
    <p className="page-intro">{t('libraryIntro')}</p>
    {featured && <section className="hero" aria-labelledby="featured-title">
      <div className="hero-copy">
        <h2 id="featured-title" lang={pilotBook ? undefined : featured.lang}>{pilotBook ? t('literature') : featured.title}</h2>
        {featured.format !== 'TXT' && !('blob' in featured) && <p lang={featured.lang}>{[featured.author, featured.year].filter(Boolean).join(' · ')}</p>}
        <p className="hero-meta">{featured.format === 'online' ? t('externalPage') : featured.format}{featured.format !== 'TXT' && !('blob' in featured) && featured.pages ? ' · ' + t('pages', { count: featured.pages }) : ''}{featured.sample ? ' · ' + t('sample') : ''}</p>
        <a className="button hero-cta" href={appHref('/reader/' + encodeURIComponent(featured.id) + (featured.format === 'TXT' ? '?resume=1' : ''))}>
          <Icon name="book" />{t(featured.format === 'TXT' ? 'resume' : 'open')}
        </a>
      </div>
      <div className="hero-art">
        {featured.format !== 'TXT' && !('blob' in featured) ? <BookCover book={featured} eager />
          : featured.format === 'TXT' && featured.cover ? <img className="hero-text-cover" src={featured.cover} alt="" />
          : <span className="school-cover hero-cover-placeholder" aria-hidden="true"><Icon name="book" /></span>}
      </div>
    </section>}
    <div className="library-grid">
      <section className="panel personal" aria-labelledby="personal">
        <h2 id="personal">{t('myBooks')}</h2>
        <div className="favorites-shelf">
          <h3>{t('favorites')}</h3>
          {favoriteFiles.length > 0 &&
            <ul className="book-list personal-list">{favoriteFiles.map((book) => (
              <li key={book.id}><BookRow {...{ book, t, favorites }} /></li>
            ))}</ul>}
          {favoriteSources.length > 0 && <Sources t={t} heading="h4" visibility={{
            open: !profile.hideFavoriteSources, onChange: (open) => update({ hideFavoriteSources: !open }),
          }}>
            {favoriteSources.map((book) => (
              <li key={book.id}><BookRow {...{ book, t, favorites }} /></li>
            ))}
          </Sources>}
          {favoriteBooks.length === 0 && <p className="muted">{t('favoritesEmpty')}</p>}
        </div>
        {imports.length > 0 && <ul className="book-list personal-list">{imports.map((book) => (
          <li key={book.id}><BookRow {...{ book, t, favorites }} /></li>
        ))}</ul>}
        <button className="button import-button" onClick={onImport}><Icon name="upload" />{t('importAction')}</button>
      </section>
      <section className="library-textbooks" aria-labelledby="textbooks">
        <header className="section-head"><h2 id="textbooks">{t('textbooks', { grade: pilotGrade })}</h2>
          <ListToggle hidden={profile.hideLibraryList} id="library-textbook-list" t={t} onClick={toggleList} />
        </header>
        <Disclosure id="library-textbook-list" open={!profile.hideLibraryList}>
          <CatalogEntries books={grade12Books} t={t} favorites={favorites} heading="h3" visibility={{
            open: !profile.hideLibrarySources, onChange: (open) => update({ hideLibrarySources: !open }),
          }} />
        </Disclosure>
      </section>
    </div>
  </>;
}

export type CatalogFilters = { grade: number; subject: string; query: string };
export const initialCatalogFilters: CatalogFilters = { grade: pilotGrade, subject: '', query: '' };

export function Catalog({ t, locale, filters, updateFilters, favorites, hidden, toggleList, visibility }: {
  t: Translate; locale: Locale; filters: CatalogFilters; updateFilters: (filters: CatalogFilters) => void;
  favorites: FavoriteActions; hidden: boolean; toggleList: () => void; visibility: SourceVisibility;
}) {
  const { grade, subject, query } = filters;
  const search = useRef<HTMLInputElement>(null);
  const normalized = normalize(query, locale);
  const gradeBooks = grade ? textbooks.filter((book) => book.grade === grade) : textbooks;
  const subjects = [...new Set(gradeBooks.map((book) => book.subject))].sort(compareSubjects);
  const results = gradeBooks.filter((book) => (
    (!subject || book.subject === subject) &&
    normalize([book.title, book.subject, editionLine(book)].join(' '), locale).includes(normalized)
  ));

  function clearSearch() {
    updateFilters({ grade, subject: '', query: '' });
    search.current?.focus();
  }

  return <>
    <h1 className="page-title">{t('catalog')}</h1>
    <p className="page-intro">{t('catalogIntro')}</p>
    <ListToggle hidden={hidden} id="catalog-textbook-list" t={t} onClick={toggleList} />
    <Disclosure id="catalog-textbook-list" open={!hidden}>
      <div className="catalog-tools">
        <div className="search-field"><Icon name="search" />
          <input ref={search} type="search" aria-label={t('searchBooks')} placeholder={t('searchBooks')} value={query}
            onChange={(event) => updateFilters({ ...filters, query: event.target.value })} />
        </div>
        <label className="catalog-filter">{t('gradeFilter')}
          <select value={grade} onChange={(event) => updateFilters({ ...filters, grade: Number(event.target.value), subject: '' })}>
            <option value={0}>{t('allGrades')}</option>
            {grades.map((item) => <option key={item} value={item}>{t('grade', { grade: item })}</option>)}
          </select>
        </label>
        <label className="catalog-filter">{t('subjectFilter')}
          <select value={subject} onChange={(event) => updateFilters({ ...filters, subject: event.target.value })}>
            <option value="">{t('allSubjects')}</option>
            {subjects.map((item) => <option key={item} value={item} lang="hy-AM">{item}</option>)}
          </select>
        </label>
      </div>
      {results.length
        ? <CatalogEntries books={results} t={t} favorites={favorites} heading="h2" visibility={visibility} />
        : <section className="panel empty-state" role="status"><Icon name="search" /><h2>{t('noResults')}</h2>
          <button className="button" onClick={clearSearch}>{t('clearSearch')}</button>
        </section>}
    </Disclosure>
  </>;
}
