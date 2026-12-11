import { appHref } from '../paths';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon, type IconName } from '../icons';
import type { Translate } from '../i18n';
import type { Book } from '../data/books';
import { FavoriteButton, type FavoriteActions } from '../FavoriteButton';

export const layouts = ['singlePage', 'fitWidth', 'continuous'] as const;
export type Layout = typeof layouts[number];

export function Tool({ icon, label, onClick, pressed }: {
  icon: IconName; label: string; onClick: () => void; pressed?: boolean;
}) {
  return <button className="icon-button" type="button" title={label} aria-label={label} aria-pressed={pressed} onClick={onClick}>
    <Icon name={icon} />
  </button>;
}

export function ReaderFrame({ book, t, favorites, children, tools, menu, popup, closePopup }: {
  book: Book; t: Translate; favorites: FavoriteActions; children: ReactNode; tools: ReactNode;
  menu: ReactNode; popup: ReactNode; closePopup: () => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const toolbarButton = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const position = useRef<{
    node: HTMLElement; ratio: number; range?: Range; offset: number; page?: HTMLElement; fraction: number;
  }>();
  const transitioning = useRef(false);
  const [full, setFull] = useState(false);
  const [reveal, setReveal] = useState(false);

  function saveScroll() {
    const node = frame.current?.querySelector<HTMLElement>('[data-reading-scroll]');
    if (!node) return;
    const bounds = node.getBoundingClientRect();
    const y = bounds.top + Math.min(48, bounds.height / 4);
    const range = document.caretRangeFromPoint?.(bounds.left + bounds.width / 2, y);
    const textRange = range && node.contains(range.startContainer) &&
      range.startContainer.parentElement?.closest('.text-document') ? range : undefined;
    const pages = node.querySelectorAll<HTMLElement>('[data-reading-page]');
    const page = Array.from(pages).find(item => item.getBoundingClientRect().bottom >= y);
    const rect = page?.getBoundingClientRect();
    position.current = {node, ratio: node.scrollTop / Math.max(1, node.scrollHeight - node.clientHeight),
      range: textRange, offset: (textRange?.getBoundingClientRect().top ?? y) - bounds.top, page,
      fraction: rect ? (y - rect.top) / Math.max(1, rect.height) : 0};
  }

  function restoreScroll() {
    requestAnimationFrame(() => {
      const saved = position.current;
      if (saved?.node.isConnected) {
        const {node, range, page, offset, fraction, ratio} = saved;
        const top = node.getBoundingClientRect().top;
        if (range && node.contains(range.startContainer) && range.startContainer.nodeType === Node.TEXT_NODE) {
          node.scrollTop += range.getBoundingClientRect().top - top - offset;
        } else if (page?.isConnected) {
          const rect = page.getBoundingClientRect();
          node.scrollTop += rect.top + rect.height * fraction - top - offset;
        } else {
          node.scrollTop = ratio * (node.scrollHeight - node.clientHeight);
        }
      }
      requestAnimationFrame(() => { transitioning.current = false; });
    });
  }

  useEffect(() => {
    function changed() {
      const active = document.fullscreenElement === frame.current;
      transitioning.current = true;
      setFull(active);
      setReveal(false);
      if (!active) requestAnimationFrame(() => toolbarButton.current?.focus({preventScroll:true}));
      restoreScroll();
    }
    document.addEventListener('fullscreenchange', changed);
    return () => document.removeEventListener('fullscreenchange', changed);
  }, []);

  useEffect(() => {
    if (!popup && !menu) return;
    function outside(event: PointerEvent) {
      const target = event.target;
      if (target instanceof Node && !popupRef.current?.contains(target) &&
        !(target instanceof Element && target.closest('.reader-toolbar'))) closePopup();
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [popup, menu, closePopup]);

  function exitFallback() {
    setFull(false);
    setReveal(false);
    restoreScroll();
    requestAnimationFrame(() => toolbarButton.current?.focus({preventScroll:true}));
  }

  useEffect(() => {
    if (!full) return;
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented || frame.current?.querySelector('dialog[open]')) return;
      saveScroll();
      transitioning.current = true;
      if (document.fullscreenElement === frame.current) void document.exitFullscreen();
      else exitFallback();
    }
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [full]);

  async function toggle() {
    saveScroll();
    transitioning.current = true;
    if (full) {
      if (document.fullscreenElement === frame.current) await document.exitFullscreen();
      else exitFallback();
      return;
    }
    closePopup();
    const node = frame.current;
    if (node?.requestFullscreen) {
      try { await node.requestFullscreen(); return; } catch { /* Embedded browsers can reject fullscreen. */ }
    }
    setFull(true);
    restoreScroll();
  }

  return <div ref={frame} className="reader-frame" data-full={full}
    onScrollCapture={full ? () => { if (!transitioning.current) saveScroll(); } : undefined}
    onKeyDown={event => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        if (!full && (popup || menu)) closePopup();
      }
    }}
    onClick={event => {
      if (!full || !(event.target instanceof Element) || event.target.closest('button,a,mark,dialog') ||
        window.getSelection()?.isCollapsed === false) return;
      setReveal(!reveal);
    }}>
    <header className="reader-toolbar">
      <a className="icon-button" href={appHref('/library')} aria-label={t('library')}><Icon name="back" /></a>
      <h1 lang={book.lang} title={book.title}>{book.title}</h1>
      {tools}
      <button ref={toolbarButton} className="icon-button" aria-label={t('fullscreen')} title={t('fullscreen')} onClick={() => void toggle()}>
        <Icon name="fullscreen" />
      </button>
    </header>
    {popup || menu ? <div ref={popupRef} className="reader-popover-shell">
      {popup}
      {menu && <div className="reader-popover reader-more">
        {menu}
        <FavoriteButton id={book.id} title={book.title} {...{favorites,t}} />
      </div>}
    </div> : null}
    {children}
    {full && <button className={'button fullscreen-exit' + (reveal ? ' revealed' : '')} onClick={() => void toggle()}>
      <Icon name="close" />{t('exitFullscreen')}
    </button>}
  </div>;
}

export function LayoutPicker({layout, choose, t}: {layout: Layout; choose: (layout: Layout) => void; t: Translate}) {
  return <div className="reader-popover reader-menu-list" aria-label={t('pageLayout')}>
    {layouts.map(value => <button key={value} className="button text-button" aria-pressed={layout === value}
      onClick={() => choose(value)}>{t(value)}</button>)}
  </div>;
}
