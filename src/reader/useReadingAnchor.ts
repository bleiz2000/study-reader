import { useLayoutEffect, useRef } from 'react';

export function useReadingAnchor() {
  const documentRef = useRef<HTMLElement>(null);
  const pending = useRef<{ range: Range; top: number }>();

  function capture() {
    const article = documentRef.current;
    const viewport = article?.closest('[data-reading-scroll]') ?? article?.closest('main');
    const bounds = article?.getBoundingClientRect();
    if (!article || !viewport || !bounds) return;
    const viewportBounds = viewport.getBoundingClientRect();
    const toolbarBottom = viewport.querySelector('.reader-toolbar')?.getBoundingClientRect().bottom ?? 0;
    const top = Math.max(bounds.top + 24, viewportBounds.top + viewport.clientHeight * .4, toolbarBottom + 4);
    const bottom = Math.min(bounds.bottom, viewportBounds.bottom);
    for (let y = top; y < bottom; y += 20) {
      const range = document.caretRangeFromPoint?.(bounds.left + bounds.width / 2, y);
      if (range && article.contains(range.startContainer) && range.startContainer.nodeType === Node.TEXT_NODE) {
        pending.current = {range, top: range.getBoundingClientRect().top};
        break;
      }
    }
  }

  useLayoutEffect(() => {
    const anchor = pending.current;
    pending.current = undefined;
    if (anchor && documentRef.current?.contains(anchor.range.startContainer)) {
      (documentRef.current.closest('[data-reading-scroll]') ?? documentRef.current.closest('main'))?.scrollBy(0, anchor.range.getBoundingClientRect().top - anchor.top);
    }
  });
  return {documentRef, capture};
}
