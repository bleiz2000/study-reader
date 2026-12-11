import { useEffect, useRef, useState } from 'react';
import { Dialog } from './Dialog';
import { Icon } from './icons';
import type { Translate, Key } from './i18n';
import { createBookId } from './bookId';
import type { ImportedBook } from './data/books';

export function ImportDialog({ t, onClose, onImport }: {
  t: Translate; onClose: () => void; onImport: (book: ImportedBook) => Promise<boolean>;
}) {
  const [message, setMessage] = useState<Key | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const request = useRef(0);
  useEffect(() => () => { request.current++; }, []);

  function close() {
    if (saving) return;
    request.current++;
    onClose();
  }

  async function load(file?: File) {
    if (!file || saving) return;
    const current = ++request.current;
    setLoading(false);
    const extension = file.name.split('.').at(-1)?.toLowerCase();
    if (extension !== 'txt' && extension !== 'pdf') return setMessage('fileTypeError');
    if (file.size > (extension === 'pdf' ? 50_000_000 : 1_000_000)) return setMessage('fileSizeError');
    setMessage(null);
    setLoading(true);
    try {
      const id = createBookId();
      const title = file.name;
      let book: ImportedBook;
      if (extension === 'pdf') {
        const header = await file.slice(0, 1024).text();
        if (!header.includes('%PDF-')) return setMessage('fileContentError');
        book = { id, title, format: 'PDF', blob: file.slice(0, file.size, 'application/pdf') };
      } else {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const encoding = bytes[0] === 255 && bytes[1] === 254 ? 'utf-16le' :
          bytes[0] === 254 && bytes[1] === 255 ? 'utf-16be' : 'utf-8';
        const content = new TextDecoder(encoding, { fatal: true }).decode(bytes).trim();
        if (!content || content.includes('\0')) return setMessage('fileContentError');
        const chapters = content.split(/(?:\r\n|\n|\r)(?:[ \t]*(?:\r\n|\n|\r))+/).map(paragraph => ['', paragraph]);
        book = { id, title, format: 'TXT', chapters };
      }
      if (request.current !== current) return;
      setSaving(true);
      if (!await onImport(book) && request.current === current) {
        setMessage('storageError');
      }
    } catch {
      if (request.current === current) setMessage('fileReadError');
    } finally {
      if (request.current === current) {
        setLoading(false);
        setSaving(false);
      }
    }
  }

  return <Dialog title={t('importAction')} t={t} onClose={close}>
    <p className="muted">{t('importLimit')}</p>
    <label className={dragging ? 'drop-zone dragging' : 'drop-zone'}
      onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        void load(event.dataTransfer.files[0]);
      }}>
      <Icon name="upload" /><span>{t('fileLabel')}</span>
      <input type="file" accept=".txt,.pdf,text/plain,application/pdf" disabled={saving} aria-describedby="import-status" onChange={(event) => {
        void load(event.currentTarget.files?.[0]);
        event.currentTarget.value = '';
      }} />
    </label>
    <div id="import-status" className={message ? 'error-text' : 'muted'} role="status">
      {message ? t(message) : loading ? t('loading') : null}
    </div>
    <button className="button" onClick={close} disabled={saving}>{t('cancel')}</button>
  </Dialog>;
}
