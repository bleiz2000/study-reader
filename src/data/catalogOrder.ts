import subjectMotifs from './subjects.json';
import type { CatalogBook } from './books';

const subjects = Object.keys(subjectMotifs);
const armenianOrder = new Intl.Collator('hy', { numeric: true, sensitivity: 'base' });
const parts = /մաս\s*(առաջին|երկրորդ|երրորդ|[0-9]+|iii|ii|i)|(?:^|[\s,(])(առաջին|երկրորդ|երրորդ|[0-9]+|iii|ii|i)(?:[-–][ա-ֆ]+)?\s+մաս/giu;

export function compareSubjects(first: string, second: string) {
  const order = (subject: string) => {
    const index = subjects.indexOf(subject);
    return index < 0 ? subjects.length : index;
  };
  return order(first) - order(second) || armenianOrder.compare(first, second);
}

function partOf(title: string) {
  const matches = Array.from(title.matchAll(parts));
  if (matches.length !== 1) return 0;
  const part = (matches[0][1] ?? matches[0][2]).toLowerCase();
  if (part === 'i' || part === 'առաջին') return 1;
  if (part === 'ii' || part === 'երկրորդ') return 2;
  if (part === 'iii' || part === 'երրորդ') return 3;
  return Number(part);
}

function sortWithinSubject(first: CatalogBook, second: CatalogBook) {
  return first.grade - second.grade
    || Number(second.format === 'PDF') - Number(first.format === 'PDF')
    || Number(!first.publisher) - Number(!second.publisher)
    || armenianOrder.compare(first.publisher ?? '', second.publisher ?? '')
    || partOf(first.title) - partOf(second.title)
    || Number(first.sourceKind === 'approval') - Number(second.sourceKind === 'approval')
    || (second.year ?? 0) - (first.year ?? 0)
    || armenianOrder.compare(first.title, second.title)
    || armenianOrder.compare(first.author ?? '', second.author ?? '')
    || armenianOrder.compare(first.id, second.id);
}

function metadataKey(value: string) {
  return value.normalize('NFKC').toLocaleLowerCase('hy').replace(/[^\p{L}\p{N}]/gu, '');
}

function publisherKey(book: CatalogBook) {
  const publisher = metadataKey(book.publisher ?? '');
  return publisher === 'զանգակ97' ? 'զանգակ' : publisher;
}

function editionTitle(book: CatalogBook) {
  const title = metadataKey(book.title.replace(/\b(?:19|20)\d{2}\b/g, '').replace(parts, ''));
  return title.endsWith(String(book.grade)) ? title.slice(0, -String(book.grade).length) : title;
}

function authorWords(book: CatalogBook) {
  return (book.author ?? '').normalize('NFKC').toLocaleLowerCase('hy')
    .replace(/(^|[^\p{L}])[\p{L}]{1,3}(?=[.։․])/gu, '$1')
    .match(/\p{L}{2,}/gu) ?? [];
}

function sameEditionFamily(first: CatalogBook, second: CatalogBook) {
  const publisher = publisherKey(first);
  if (first.grade !== second.grade || first.subject !== second.subject || !publisher
    || publisher !== publisherKey(second) || partOf(first.title) !== partOf(second.title)
    || editionTitle(first) !== editionTitle(second)) return false;
  const a = authorWords(first);
  const b = authorWords(second);
  const [shorter, longer] = a.length > b.length ? [b, a] : [a, b];
  return shorter.length > 0 && (shorter.length > 1 || longer.length === 1)
    && shorter.every((word) => longer.some((candidate) =>
      candidate === word || (word.length >= 5 && candidate.length >= 5
        && Math.abs(word.length - candidate.length) === 1
        && (candidate.startsWith(word) || word.startsWith(candidate)))));
}

function editionPriority(book: CatalogBook) {
  if (book.format === 'PDF') return 0;
  return book.sourceKind === 'book' ? 1 : book.sourceKind === 'catalog' ? 2 : 3;
}

export function groupEditions(books: readonly CatalogBook[]) {
  const families: { book: CatalogBook; alternatives: CatalogBook[] }[] = [];
  for (const book of books) {
    const family = families.find((candidate) => sameEditionFamily(candidate.book, book));
    if (!family) {
      families.push({ book, alternatives: [] });
      continue;
    }
    const priority = editionPriority(book) - editionPriority(family.book);
    if (priority < 0 || (priority === 0 && (book.year ?? 0) > (family.book.year ?? 0))) {
      family.alternatives.push(family.book);
      family.book = book;
    } else {
      family.alternatives.push(book);
    }
  }
  return families;
}

export function groupTextbooks(books: readonly CatalogBook[]) {
  const groups = new Map<string, CatalogBook[]>();
  for (const book of books) {
    const group = groups.get(book.subject);
    if (group) group.push(book);
    else groups.set(book.subject, [book]);
  }
  return Array.from(groups)
    .sort(([first], [second]) => compareSubjects(first, second))
    .map(([subject, entries]) => ({ subject, books: entries.sort(sortWithinSubject) }));
}

export function textbookMotif(subject: string) {
  const motifs: Readonly<Partial<Record<string, string>>> = subjectMotifs;
  return motifs[subject];
}
