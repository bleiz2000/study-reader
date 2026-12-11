import { assetHref } from '../paths';
import grade01 from '../../public/books/01/catalog.json';
import grade02 from '../../public/books/02/catalog.json';
import grade03 from '../../public/books/03/catalog.json';
import grade04 from '../../public/books/04/catalog.json';
import grade05 from '../../public/books/05/catalog.json';
import grade06 from '../../public/books/06/catalog.json';
import grade07 from '../../public/books/07/catalog.json';
import grade08 from '../../public/books/08/catalog.json';
import grade09 from '../../public/books/09/catalog.json';
import grade10 from '../../public/books/10/catalog.json';
import grade11 from '../../public/books/11/catalog.json';
import grade12 from '../../public/books/12/catalog.json';
import legacyBooks from './legacy-books.json';

export type TextBook = {
  id: string;
  title: string;
  format: 'TXT';
  chapters: string[][];
  cover?: string;
  lang?: string;
  sample?: true;
};

type TextbookRecord = {
  id: string;
  title: string;
  subject: string;
  grade: number;
  author?: string;
  publisher?: string;
  year?: number;
  pages?: number;
  source: string;
  sourceKind: string;
  file?: string;
  lang?: 'hy-AM' | 'ru';
  sample?: boolean;
};

type CatalogEntry = Omit<TextbookRecord, 'file' | 'lang' | 'sourceKind'> & {
  lang: 'hy-AM' | 'ru';
  sourceKind: 'book' | 'catalog' | 'approval';
};
export type LocalTextbook = CatalogEntry & { format: 'PDF'; file: string };
export type CatalogBook = LocalTextbook | (CatalogEntry & { format: 'online'; file?: undefined });
export type ImportedPdf = { id: string; title: string; format: 'PDF'; blob: Blob; lang?: string; sample?: false };
export type ImportedBook = TextBook | ImportedPdf;
export type Book = CatalogBook | ImportedBook;

const gradeRecords: TextbookRecord[][] = [
  grade01, grade02, grade03, grade04, grade05, grade06,
  grade07, grade08, grade09, grade10, grade11, grade12,
];

export const grades = gradeRecords.map((_, index) => index + 1);
export const pilotGrade = 12;
export const textbooks = gradeRecords.flat().map((record): CatalogBook => {
  const { file, lang = 'hy-AM', sourceKind, ...rest } = record;
  const entry: CatalogEntry = {
    ...rest,
    lang,
    sourceKind: sourceKind === 'book' || sourceKind === 'approval' ? sourceKind : 'catalog',
  };
  return file ? { ...entry, format: 'PDF', file: assetHref(file) } : { ...entry, format: 'online' };
});
export const grade12Books = textbooks.filter((book) => book.grade === pilotGrade);
export const featuredTextbook = grade12Books.find(
  book => book.id === 'hy-literature-12',
);
const legacy: TextBook[] = legacyBooks.map((book) => ({ ...book, format: 'TXT', sample: true, cover: assetHref(book.cover) }));

export function findBook(id: string, imports: ImportedBook[]): Book | undefined {
  return textbooks.find((book) => book.id === id)
    ?? imports.find((book) => book.id === id)
    ?? legacy.find((book) => book.id === id);
}

export function normalize(text: string, locale: string) {
  return text.normalize('NFKC').toLocaleLowerCase(locale).trim();
}
