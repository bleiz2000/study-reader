import ru from '../public/locales/ru.json';
import en from '../public/locales/en.json';
import hy from '../public/locales/hy-AM.json';
import type { Locale } from './storage';

const dictionaries = { ru, en, 'hy-AM': hy } satisfies Record<Locale, typeof ru>;

export type Key = keyof typeof ru;
export type Translate = (key: Key, values?: Record<string, string | number>) => string;

export function translate(locale: Locale): Translate {
  return (key, values = {}) => (dictionaries[locale][key] ?? key).replace(/\{(\w+)\}/g, (token, name: string) => {
    if (!(name in values)) return token;
    const value = values[name];
    return typeof value === 'number' ? new Intl.NumberFormat(locale).format(value) : value;
  });
}
