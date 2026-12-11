import type { Translate } from '../i18n';
import type { Profile } from '../storage';

export function Bookmarks({ book, profile, update, t, title, excerpt, jump }: {
  book: string; profile: Profile; update: (patch: Partial<Profile>) => boolean; t: Translate;
  title: (section: number) => string; excerpt: (section: number) => string | undefined;
  jump: (section: number, annotation?: string) => void;
}) {
  const prefix = book + ':';
  const entries = Object.entries(profile.marks).flatMap(([key, value]) => {
    if (!key.startsWith(prefix) || !value) return [];
    const section = Number(key.slice(prefix.length));
    if (!Number.isSafeInteger(section) || section < 0) return [];
    return [{ key, section, quote: excerpt(section), annotation: undefined, remove: () => {
      const marks = { ...profile.marks };
      delete marks[key];
      update({ marks });
    } }];
  });
  const fragments = profile.annotations.filter(a => a.book === book && a.bookmark).map(a => ({
    key: a.id, section: a.section, quote: a.quote, annotation: a.id,
    remove: () => update({ annotations: profile.annotations.map(item => item.id === a.id ? { ...item, bookmark: false } : item) }),
  }));
  const all = [...entries, ...fragments].sort((a, b) => a.section - b.section);
  return all.length ? <ul className="bookmark-list">{all.map(item => <li key={item.key}>
    <button className="button text-button bookmark-destination" onClick={() => jump(item.section, item.annotation)}>
      <strong>{title(item.section)}</strong>{item.quote && <span>{item.quote.slice(0, 140)}</span>}
    </button>
    <button className="button text-button" onClick={item.remove}>{t('erase')}</button>
  </li>)}</ul> : <p>{t('noMarks')}</p>;
}
