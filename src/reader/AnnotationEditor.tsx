import { useState } from 'react';
import { colors, type Annotation } from '../storage';
import type { Translate } from '../i18n';

export function AnnotationEditor({ value, t, existing, onSave, onRemove, onCancel }: {
  value: Annotation; t: Translate; existing: boolean;
  onSave: (value: Annotation) => void; onRemove: () => void; onCancel: () => void;
}) {
  const [draft, setDraft] = useState(value);
  return <form className="annotation-editor" onSubmit={event => { event.preventDefault(); onSave(draft); }}>
    <blockquote>{draft.quote}</blockquote>
    <fieldset className="annotation-palette"><legend>{t('highlight')}</legend><div className="annotation-colors">
      {colors.map(color => <button type="button" key={color} className="button color-swatch"
        aria-label={t(color)} title={t(color)} aria-pressed={draft.color === color}
        onClick={() => setDraft({...draft, color})}><span data-ink={color} aria-hidden="true">{draft.color === color ? '✓' : ''}</span></button>)}
    </div></fieldset>
    <label className="check"><input type="checkbox" checked={Boolean(draft.bookmark)}
      onChange={event => setDraft({...draft, bookmark: event.target.checked})}/>{t('bookmark')}</label>
    <label>{t('fragmentNote')}<textarea value={draft.note} rows={3}
      onChange={event => setDraft({...draft, note: event.target.value})} /></label>
    <div className="reader-secondary">
      <button className="button primary" type="submit">{t('save')}</button>
      {existing && <button className="button text-button" type="button" onClick={onRemove}>{t('erase')}</button>}
      <button className="button text-button" type="button" onClick={onCancel}>{t('cancel')}</button>
    </div>
  </form>;
}
