import { Icon } from './icons';
import type { Translate } from './i18n';

export type FavoriteActions = {
  ids: ReadonlySet<string>;
  toggle: (id: string) => void;
};

export function FavoriteButton({ id, title, favorites, t }: {
  id: string; title: string; favorites: FavoriteActions; t: Translate;
}) {
  const selected = favorites.ids.has(id);
  const label = t(selected ? 'removeFavorite' : 'addFavorite') + ' · ' + title;
  return <button type="button" className="icon-button favorite-toggle" aria-pressed={selected}
    aria-label={label} title={label} onClick={() => favorites.toggle(id)}><Icon name="star" /></button>;
}
