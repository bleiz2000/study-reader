import { useLayoutEffect, useRef, type UIEvent } from 'react';

export function useContinuous(active: boolean, page: number, onVisible: (page: number) => void) {
  const viewport = useRef<HTMLDivElement>(null);
  const visible = useRef<number>();
  useLayoutEffect(() => {
    if (!active || visible.current === page) return;
    const scroll = viewport.current;
    const item = scroll?.querySelector<HTMLElement>(`[data-reading-page="${page}"]`);
    if (scroll && item) {
      visible.current = page;
      scroll.scrollTop += item.getBoundingClientRect().top - scroll.getBoundingClientRect().top;
    }
  });
  useLayoutEffect(() => {
    if (!active) visible.current = undefined;
  }, [active]);

  function track(event: UIEvent<HTMLDivElement>) {
    if (!active) return;
    const scroll = event.currentTarget;
    const top = scroll.getBoundingClientRect().top + Math.min(90, scroll.clientHeight / 4);
    const pages = scroll.querySelectorAll<HTMLElement>('[data-reading-page]');
    let low = 0;
    let high = pages.length - 1;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (pages[middle].getBoundingClientRect().bottom <= top) low = middle + 1;
      else high = middle;
    }
    const next = Number(pages[low]?.dataset.readingPage);
    if (!Number.isFinite(next) || next === visible.current) return;
    visible.current = next;
    if (next !== page) onVisible(next);
  }
  return {viewport, track};
}
