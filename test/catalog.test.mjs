import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const readJson = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));

test('grade folders index distinct editions and only available local files', async () => {
  const motifs = await readJson('../src/data/subjects.json');
  const ids = new Set();
  const subjects = new Set();
  const allowedSources = ['lib.armedu.am', 'dshh.am'];
  const subjectsWithVariants = new Set();

  for (let grade = 1; grade <= 12; grade++) {
    const folder = String(grade).padStart(2, '0');
    const books = await readJson('../public/books/' + folder + '/catalog.json');
    assert.ok(books.length > 0, 'Expected textbooks for grade ' + grade);
    for (const book of books) {
      assert.equal(book.grade, grade);
      assert.ok(book.title.trim() && book.subject.trim());
      subjects.add(book.subject);
      assert.ok(!ids.has(book.id), 'Duplicate ID ' + book.id);
      ids.add(book.id);

      const url = new URL(book.source);
      assert.equal(url.protocol, 'https:');
      assert.ok(allowedSources.includes(url.hostname), book.source);
      assert.ok(['book', 'catalog', 'approval'].includes(book.sourceKind));
      assert.equal(book.file, undefined, 'Public catalog must link to the source: ' + book.id);
      const variants = books.filter((other) => other.subject === book.subject && other.publisher !== book.publisher);
      if (book.publisher && variants.some((other) => other.publisher)) subjectsWithVariants.add(book.subject);
    }
  }

  assert.ok(ids.has('hy-literature-12'), 'Existing reader links must still work');
  assert.equal(ids.size, 322);
  assert.ok(subjectsWithVariants.has('Հայ գրականություն'));
  const cover = await readFile(new URL('../public/covers/school-cover-binding.webp', import.meta.url));
  assert.equal(cover.subarray(8, 12).toString(), 'WEBP');
  const usedMotifs = new Set();
  for (const subject of subjects) {
    const motif = motifs[subject];
    assert.ok(motif, 'Missing subject motif for ' + subject);
    assert.ok(!usedMotifs.has(motif), 'Reused subject motif for ' + subject);
    usedMotifs.add(motif);
    const image = await readFile(new URL('../public/covers/subjects/' + motif + '.webp', import.meta.url));
    assert.equal(image.subarray(8, 12).toString(), 'WEBP');
  }
});

test('every localized string has the same interpolation keys', async () => {
  const [russian, english, armenian] = await Promise.all(['ru', 'en', 'hy-AM'].map(
    (locale) => readJson('../public/locales/' + locale + '.json'),
  ));
  const tokens = (value) => [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
  for (const translation of [english, armenian]) {
    assert.deepEqual(Object.keys(translation).sort(), Object.keys(russian).sort());
    for (const [key, value] of Object.entries(russian)) {
      assert.ok(translation[key].trim(), key);
      assert.deepEqual(tokens(translation[key]), tokens(value), key);
    }
  }
});
