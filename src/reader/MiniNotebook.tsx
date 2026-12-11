import { appHref } from '../paths';
import { useEffect, useId, useRef, useState } from 'react';
import { saveAnnotation } from './saveAnnotation';
import { AnnotationEditor } from './AnnotationEditor';
import type { Translate } from '../i18n';
import type { Annotation, Profile } from '../storage';

export function MiniNotebook({ book, profile, update, t, close, jump, title, noteKey, noteLabel }: {
  book: string; profile: Profile; update: (patch: Partial<Profile>) => boolean; t: Translate;
  close: () => void; jump: (section: number, id?: string) => void; title: (section: number) => string;
  noteKey: string; noteLabel: string;
}) {
  const heading = useId();
  const closeButton = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState('');
  const [status, setStatus] = useState<'saved' | 'storageError'>();
  const entries = profile.annotations.filter(a => a.book === book);
  const notes = [...new Set([noteKey, ...Object.keys(profile.notes).filter(key => key.startsWith(book + ':') && profile.notes[key])])];

  useEffect(() => {
    const trigger = document.activeElement;
    closeButton.current?.focus({preventScroll:true});
    return () => { if (trigger instanceof HTMLElement) trigger.focus({preventScroll:true}); };
  }, []);

  function save(annotation: Annotation, remove = false) {
    const saved = saveAnnotation(profile, update, annotation, remove);
    setStatus(saved ? 'saved' : 'storageError');
    if (saved) setEditing('');
  }

  return <aside className="mini-notebook" aria-labelledby={heading} onKeyDown={event => {
    if (event.key === 'Escape') { event.stopPropagation(); close(); }
  }}>
    <header><h2 id={heading}>{t('notebook')}</h2>
      <button ref={closeButton} className="button text-button" onClick={close}>{t('close')}</button>
    </header>
    <div className="mini-notebook-body">
      <div role="status">{status ? t(status) : ''}</div>
      <h3>{t('fragmentAnnotations')}</h3>
      {!entries.length && <p className="muted">{t('annotationEmptyHint')}</p>}
      <ul className="mini-entries">
        {entries.map(a => <li key={a.id}>
          {editing === a.id ? <AnnotationEditor value={a} t={t} existing
            onSave={value => save(value)} onRemove={() => save(a, true)} onCancel={() => setEditing('')} />
          : <>
            <button className="button text-button mini-quote" onClick={() => jump(a.section, a.id)}>
              <span>{title(a.section)}</span><mark data-ink={a.color}>{a.quote}</mark>
            </button>
            {a.note && <p>{a.note}</p>}
            <button className="button text-button" onClick={() => { setEditing(a.id); setStatus(undefined); }}>{t('editAnnotation')}</button>
            <button className="button text-button" onClick={() => save(a, true)}>{t('erase')}</button>
          </>}
        </li>)}
      </ul>
      <h3>{t(noteLabel === t('bookNoteLabel') ? 'bookNoteLabel' : 'sectionNotes')}</h3>
      {notes.map(key => {
        const section = Number(key.slice(book.length + 1));
        const label = key === noteKey ? noteLabel : title(section);
        return <details key={key} className="mini-legacy-note"><summary>{profile.notes[key] ? (key === noteKey ? t('editGeneralNote') : label) : t('writeNote')}</summary>
          <form onSubmit={event => {
            event.preventDefault();
            const text = String(new FormData(event.currentTarget).get('note') ?? '');
            setStatus(update({notes: {...profile.notes, [key]:text}}) ? 'saved' : 'storageError');
          }}>
            <textarea key={profile.notes[key]} aria-label={label} name="note" rows={3} defaultValue={profile.notes[key] ?? ''} />
            <button className="button text-button" type="submit">{t('save')}</button>
            {profile.notes[key] && <button className="button text-button" type="button" onClick={() => {
              const notes = {...profile.notes};
              delete notes[key];
              setStatus(update({notes}) ? 'saved' : 'storageError');
            }}>{t('erase')}</button>}
            {key !== noteKey && <button className="button text-button" type="button" onClick={() => jump(section)}>{t('returnToExcerpt')}</button>}
          </form>
        </details>;
      })}
    </div>
    <footer><a className="button text-button" href={appHref('/notebook')}>{t('openNotebook')}</a></footer>
  </aside>;
}
