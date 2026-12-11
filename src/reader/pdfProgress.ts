import type { Locale } from '../storage';

const units = [
  {unit: 'gigabyte', size: 1024 ** 3},
  {unit: 'megabyte', size: 1024 ** 2},
  {unit: 'kilobyte', size: 1024},
  {unit: 'byte', size: 1},
] as const;

export function formatBytes(bytes: number, locale: Locale) {
  const value = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  const {unit, size} = units.find(entry => value >= entry.size) ?? units[units.length - 1];
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit,
    unitDisplay: 'short',
    maximumFractionDigits: value / size >= 10 ? 0 : 1,
  }).format(value / size);
}

export function percentLoaded(loaded: number, total: number) {
  if (!(total > 0) || !(loaded > 0)) return 0;
  return Math.min(100, Math.round((loaded / total) * 100));
}
