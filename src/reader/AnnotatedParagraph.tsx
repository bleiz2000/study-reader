import { routeParams } from '../paths';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { type Annotation, type Profile } from '../storage';
import { saveAnnotation } from './saveAnnotation';
import { AnnotationEditor } from './AnnotationEditor';
import { Dialog } from '../Dialog';
import { createBookId } from '../bookId';
import type { Translate } from '../i18n';

export function AnnotatedParagraph({ text, book, section, paragraph, profile, update, t, target = routeParams().get('annotation') }: {
  target?: string | null; text: string; book: string; section: number; paragraph: number; profile: Profile;
  update: (patch: Partial<Profile>) => boolean; t: Translate;
}) {
  const element = useRef<HTMLParagraphElement>(null);
  const [draft, edit] = useState<Annotation | null>(() => {
    if (!routeParams().has('edit')) return null;
    return profile.annotations.find(a => a.id === target && a.book === book && a.section === section && a.paragraph === paragraph) ?? null;
  });
  const entries = profile.annotations.filter(a => a.book === book && a.section === section && a.paragraph === paragraph).sort((a,b) => a.start-b.start);
  const [status, setStatus] = useState<'saved' | null>(null);
  const [selected, setSelected] = useState<{start: number; end: number; quote: string} | null>(null);
  useEffect(() => {
    if (!target) return;
    const anchor = document.getElementById(target);
    if (anchor && element.current?.contains(anchor)) {
      anchor.focus({preventScroll:true});
      anchor.scrollIntoView({block:'center'});
    }
  }, [target]);
  useEffect(() => {
    function readSelection() {
      const selection = window.getSelection();
      const node = element.current;
      if (!node || !selection?.rangeCount || selection.isCollapsed) { setSelected(null); return; }
      const range = selection.getRangeAt(0);
      if (!node.contains(range.commonAncestorContainer)) { setSelected(null); return; }
      const prefix = range.cloneRange();
      prefix.selectNodeContents(node);
      prefix.setEnd(range.startContainer, range.startOffset);
      const start = prefix.toString().length;
      const quote = range.toString();
      setSelected(quote.trim() ? {start, end:start + quote.length, quote} : null);
    }
    document.addEventListener('selectionchange', readSelection);
    return () => document.removeEventListener('selectionchange', readSelection);
  }, []);
  useEffect(() => {
    if (!status) return;
    const timer = window.setTimeout(() => setStatus(null), 2300);
    return () => clearTimeout(timer);
  }, [status]);

  function startHighlight() {
    if (!selected) return;
    const {start,end} = selected;
    edit(entries.find(a => start < a.end && end > a.start) ?? {
      ...selected, id:createBookId(), book, section, paragraph, note:'', color:'amber',
    });
    window.getSelection()?.removeAllRanges();
  }
  const content: ReactNode[] = [];
  let cursor = 0;
  for (const a of entries) {
    content.push(text.slice(cursor,a.start), <mark key={a.id} id={a.id} data-ink={a.color} tabIndex={0} role="button"
      onClick={() => { if (window.getSelection()?.isCollapsed !== false) edit(a); }} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); edit(a); } }}>{a.quote}</mark>);
    cursor = a.end;
  }
  function save(value: Annotation, remove = false) {
    if (saveAnnotation(profile, update, value, remove)) {
      setStatus(remove ? null : 'saved');
      edit(null);
    }
  }
  return <><p ref={element}>{content}{text.slice(cursor)}</p>
    {selected && !draft && <button className="button primary selection-action" onMouseDown={event => event.preventDefault()} onClick={startHighlight}>
      {t('highlight')}
    </button>}
    {draft && <Dialog title={t('fragmentNote')} t={t} onClose={() => edit(null)}>
      <AnnotationEditor value={draft} t={t} existing={entries.some(a => a.id === draft.id)}
        onSave={value => save(value)} onRemove={() => save(draft, true)} onCancel={() => edit(null)} />
    </Dialog>}
    <span className={status ? "reader-feedback" : ""} role="status">{status ? t(status) : ''}</span>
  </>;
}
