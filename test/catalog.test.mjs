import assert from 'node:assert/strict';
import { open, readFile } from 'node:fs/promises';
import test from 'node:test';

const readJson = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));

test('grade folders index distinct editions and only available local files', async () => {
  const motifs = await readJson('../src/data/subjects.json');
  const ids = new Set();
  const subjects = new Set();
  const allowedSources = ['lib.armedu.am', 'dshh.am'];
  const subjectsWithVariants = new Set();
  let localCount = 0;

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
      if (book.file) {
        localCount++;
        assert.equal(book.rights, 'provided-copy');
        assert.ok(book.file.startsWith('/books/' + folder + '/'));
        if (book.file.endsWith('/hayots-lezu-12-2026.pdf')) {
          const parts = await readFile(new URL('../public/books/12/parts/hayots-lezu-12-2026.pdf.part00', import.meta.url));
          assert.equal(parts.subarray(0, 5).toString(), '%PDF-');
          assert.ok(parts.length > 80_000_000);
        } else {
          const file = await open(new URL('../public' + book.file, import.meta.url));
          try {
            const {buffer} = await file.read(Buffer.alloc(5),0,5,0);
            assert.equal(buffer.toString(), '%PDF-');
          } finally { await file.close(); }
        }
      }
      const variants = books.filter((other) => other.subject === book.subject && other.publisher !== book.publisher);
      if (book.publisher && variants.some((other) => other.publisher)) subjectsWithVariants.add(book.subject);
    }
  }

  assert.ok(ids.has('hy-literature-12'), 'Existing reader links must still work');
  assert.ok(localCount > 0);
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
