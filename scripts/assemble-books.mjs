import { access, readdir, readFile, writeFile } from 'node:fs/promises';
const partsDir = new URL('../public/books/12/parts/', import.meta.url);
const output = new URL('../public/books/12/hayots-lezu-12-2026.pdf', import.meta.url);

try {
  await access(output);
} catch {
  const names = (await readdir(partsDir)).filter((name) => name.startsWith('hayots-lezu-12-2026.pdf.part')).sort();
  if (!names.length) throw new Error('Textbook PDF parts are missing.');
  const chunks = await Promise.all(names.map((name) => readFile(new URL(name, partsDir))));
  if (!chunks[0].subarray(0, 5).equals(Buffer.from('%PDF-'))) throw new Error('Textbook PDF parts are invalid.');
  await writeFile(output, Buffer.concat(chunks));
}
