import { assetHref } from './paths';
import type { CatalogBook } from './data/books';
import { textbookMotif } from './data/catalogOrder';

export function BookCover({ book, eager = false }: { book: CatalogBook; eager?: boolean }) {
  const motif = textbookMotif(book.subject);
  const motifSrc = motif ? assetHref('/covers/subjects/' + motif + '.webp') : undefined;
  return <span className="school-cover" data-subject={motif} aria-hidden="true">
    <span className="school-cover-title" lang={book.lang}>{book.subject}</span>
    <span className="school-cover-grade">{book.grade}</span>
    {motifSrc && <img className="school-cover-motif" src={motifSrc} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" />}
  </span>;
}
