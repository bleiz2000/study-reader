import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { renderPdfPage } from '../adapters/pdf';
import type { Translate } from '../i18n';
import type { Profile } from '../storage';

export function PdfCanvas({document, page, ratio, lazy, dark, lite, preset, t, onSettled}: {
  document: PDFDocumentProxy; page: number; ratio: number; lazy: boolean; dark: boolean; lite: boolean;
  preset: Profile['preset']; t: Translate; onSettled?: (page: number) => void;
}) {
  const sheet = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(!lazy);
  const [pageRatio, setPageRatio] = useState<number>();
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    if (!lazy || !sheet.current) return;
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), {
      root: sheet.current.closest('[data-reading-scroll]'), rootMargin: '220px 0px',
    });
    observer.observe(sheet.current);
    return () => observer.disconnect();
  }, [lazy]);

  useEffect(() => {
    if (!near || !canvas.current || !overlay.current) return;
    const surface = canvas.current;
    const images = overlay.current;
    let active = true;
    let render: ReturnType<typeof renderPdfPage> | undefined;
    setStatus('loading');
    document.getPage(page).then(pdfPage => {
      if (!active) return;
      const size = pdfPage.getViewport({scale:1});
      setPageRatio(size.width / size.height);
      render = renderPdfPage(pdfPage, surface, images, lite ? 950 : 1440);
      return render.promise;
    }).then(() => {
      if (active) setStatus('ready');
    }).catch(() => {
      if (active) setStatus('failed');
    });
    return () => { active = false; render?.cancel(); };
  }, [near, document, page, lite]);

  useEffect(() => {
    if (status !== 'loading') onSettled?.(page);
  }, [status, page, onSettled]);

  return <div ref={sheet} className="pdf-sheet" data-preset={preset} data-reading-page={page}
    data-inverted={dark && preset !== 'mono'} data-status={status}
    style={{'--page-ratio':pageRatio ?? ratio} as CSSProperties}>
    {near && <>
      <div className="pdf-paper" data-dark={dark && preset !== 'mono'} style={{visibility:status === 'ready' ? 'visible' : 'hidden'}}>
        <canvas ref={canvas} role="img" aria-label={t('pdfPageLabel', { number: page })} />
        <canvas ref={overlay} className="pdf-original-images" aria-hidden="true" />
      </div>
      {status !== 'ready' && <p className="muted pdf-state" role="status">{t(status === 'failed' ? 'pdfPageError' : 'opening')}</p>}
    </>}
  </div>;
}
