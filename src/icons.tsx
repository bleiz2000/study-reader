const paths = {
  book: 'M12 6c-3-3-7-3-10-2v15c3-1 7-1 10 2 3-3 7-3 10-2V4c-3-1-7-1-10 2Zm0 0v15',
  grid: 'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
  settings: 'M4 7h16M4 17h16M8 4v6m8 4v6',
  plus: 'M12 5v14M5 12h14',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
  moon: 'M21 13a9 9 0 1 1-10-10 7 7 0 0 0 10 10Z',
  right: 'm9 18 6-6-6-6',
  left: 'm15 18-6-6 6-6',
  down: 'm6 9 6 6 6-6',
  star: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2-4.5-4.4 6.2-.9z',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  back: 'M20 12H5m6-6-6 6 6 6',
  upload: 'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
  search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-1 5 5 5',
  close: 'm6 6 12 12M18 6 6 18',
  note: 'M5 3h14v13l-5 5H5Zm9 18v-5h5M8 8h8m-8 4h6',
  mark: 'M6 3h12v18l-6-4-6 4z',
  menu: 'M4 6h16M4 12h16M4 18h16',
  download: 'M12 3v13m-5-5 5 5 5-5M4 16v4h16v-4',
  fullscreen: 'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  more: 'M5 12h1m5 0h1m5 0h1',
  layout: 'M4 4h16v16H4zM8 8h8m-8 4h8m-8 4h5',
  filter: 'M3 5h18l-7 8v5l-4 2v-7z',
  external: 'M13 4h7v7m0-7-9 9m6 0v7H4V7h7',
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name }: { name: IconName }) {
  return <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}
