import { useState } from 'react';
import { colors, type Annotation, type Profile } from './storage';
import type { Translate } from './i18n';
import { findBook } from './data/books';

export function Notebook({ profile, t, jump }: {profile: Profile; t: Translate; jump:(a:Annotation, edit?: boolean)=>void}) {
  const [book,setBook] = useState('');
  const [color,setColor] = useState('');
  const [query,setQuery] = useState('');
  const title = (id:string) => findBook(id,profile.imports)?.title ?? id;
  const sectionNotes: Annotation[] = Object.entries(profile.notes).flatMap(([key,note]) => {
    if (!note.trim()) return [];
    const split = key.lastIndexOf(':');
    const book = key.slice(0,split);
    const section = Number(key.slice(split+1));
    const source = findBook(book,profile.imports);
    if (source?.format !== 'TXT') return [];
    const quote = source.chapters[section]?.slice(1).join(' ').slice(0,240) ?? '';
    return [{id:key,book,section,paragraph:0,start:0,end:0,quote,note,color:'amber'}];
  });
  const all = [...profile.annotations,...sectionNotes];
  const entries = all.filter(a => (!book || book === a.book) && (!color || (a.end > 0 && color === a.color))
    && (a.note+' '+a.quote).toLocaleLowerCase(profile.locale).includes(query.trim().toLocaleLowerCase(profile.locale)));
  return <section><h1>{t('notebook')}</h1><div className="settings-controls">
    <select aria-label={t('allBooks')} value={book} onChange={e=>setBook(e.target.value)}><option value="">{t('allBooks')}</option>
      {[...new Set(all.map(a=>a.book))].map(id=><option key={id} value={id}>{title(id)}</option>)}</select>
    <select aria-label={t('allColors')} value={color} onChange={e=>setColor(e.target.value)}><option value="">{t('allColors')}</option>
      {colors.map(c=><option key={c} value={c}>{t(c)}</option>)}</select>
    <label>{t('searchNotes')}<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
    {entries.map(a=><article className="panel" key={a.id}><h2>{title(a.book)}</h2>{a.quote && <blockquote>{a.end ? <mark data-ink={a.color}>{a.quote}</mark> : a.quote}</blockquote>}
      {a.end > 0 && <p>{t(a.color)}</p>}<p>{a.note}</p><button className="button" onClick={()=>jump(a)}>{t('returnToExcerpt')}</button> {a.end > 0 && <button className="button" onClick={() => jump(a, true)}>{t('editAnnotation')}</button>}</article>)}
    {!entries.length && <p>{t('noResults')}</p>}</section>;
}
