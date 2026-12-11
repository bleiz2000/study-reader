import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject, type TouchEvent } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { loadPdf, type PdfLoadProgress } from '../adapters/pdf';
import { PdfLoading } from './PdfLoading';
import { formatBytes, percentLoaded } from './pdfProgress';
import type { Translate } from '../i18n';
import type { Profile } from '../storage';
import { AnnotatedParagraph } from './AnnotatedParagraph';
import { PdfCanvas } from './PdfCanvas';
import { useContinuous } from './useContinuous';
import type { Layout } from './ReaderFrame';
import { Icon } from '../icons';

export default function PdfPages({file, page, onPage, dark, lite, t, book, profile, update, target, textOpen, layout, documentRef}: {
  target: {id: string}; book: string; profile: Profile; update: (patch: Partial<Profile>) => boolean;
  file: string; page: number; onPage: (page: number, scrolling?: boolean) => void;
  dark: boolean; lite: boolean; t: Translate; textOpen: boolean; layout: Layout; documentRef: RefObject<HTMLElement>;
}) {
  const [document, setDocument] = useState<PDFDocumentProxy>();
  const [ratio, setRatio] = useState(.707);
  const [loadFailed, setLoadFailed] = useState(false);
  const [progress, setProgress] = useState<PdfLoadProgress>();
  const [paintedPage, setPaintedPage] = useState<number>();
  const [editedPage, setEditedPage] = useState<{from: number; value: string}>();
  const [pageText, setPageText] = useState<{page:number; text:string}>();
  const swipeStart = useRef<{x:number; y:number; pointerId?:number}>();
  const flipDirection = useRef<'next' | 'previous'>('next');
  const pageCount = document?.numPages ?? 0;
  const current = Math.max(1, Math.min(page, pageCount));
  const inputValue = editedPage?.from === current ? editedPage.value : String(current);
  const pageChanged = inputValue !== String(current);
  const previousCanvas = !textOpen && paintedPage !== undefined && paintedPage !== current ? paintedPage : undefined;
  const continuous = layout === 'continuous' && !textOpen;
  const {viewport, track} = useContinuous(continuous && pageCount > 0, current, next => onPage(next, true));

  function turnToPage(next: number) {
    flipDirection.current = next > current ? 'next' : 'previous';
    onPage(next);
  }

  function canStartSwipe(target: EventTarget | null) {
    return !continuous && !textOpen && !(target instanceof Element &&
      target.closest('button, a, input, textarea, select, [role="button"]'));
  }

  function finishSwipe(x: number, y: number, pointerId?: number) {
    const start = swipeStart.current;
    swipeStart.current = undefined;
    if (!start || (start.pointerId !== undefined && start.pointerId !== pointerId) || continuous || textOpen) return;
    const deltaX = x - start.x;
    const deltaY = y - start.y;
    if (Math.abs(deltaX) < 40 || Math.abs(deltaX) < Math.abs(deltaY)) return;
    const next = current + (deltaX < 0 ? 1 : -1);
    if (next >= 1 && next <= pageCount) turnToPage(next);
  }

  function startPointerSwipe(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'touch' || !event.isPrimary || !canStartSwipe(event.target)) {
      swipeStart.current = undefined;
      return;
    }
    swipeStart.current = {x:event.clientX,y:event.clientY,pointerId:event.pointerId};
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function endPointerSwipe(event: PointerEvent<HTMLDivElement>) {
    if (swipeStart.current?.pointerId !== event.pointerId) return;
    finishSwipe(event.clientX,event.clientY,event.pointerId);
  }

  function startTouchSwipe(event: TouchEvent<HTMLDivElement>) {
    if ('PointerEvent' in window) return;
    const target = event.target;
    if (event.touches.length !== 1 || !canStartSwipe(target)) {
      swipeStart.current = undefined;
      return;
    }
    const touch = event.touches[0];
    swipeStart.current = {x:touch.clientX,y:touch.clientY};
  }

  function endTouchSwipe(event: TouchEvent<HTMLDivElement>) {
    if ('PointerEvent' in window || event.changedTouches.length !== 1) return;
    const touch = event.changedTouches[0];
    finishSwipe(touch.clientX,touch.clientY);
  }

  function cancelTouchSwipe() {
    if (!('PointerEvent' in window)) swipeStart.current = undefined;
  }

  useEffect(() => {
    let active = true;
    setProgress(undefined);
    const loading = loadPdf(file, next => {
      if (active) setProgress(next);
    });
    loading.promise.then(async loaded => {
      const first = await loaded.getPage(1);
      if (!active) return;
      const size = first.getViewport({scale:1});
      setRatio(size.width / size.height);
      setDocument(loaded);
    }).catch(() => {
      if (active) setLoadFailed(true);
    });
    return () => {
      active = false;
      void loading.destroy().catch(() => {});
    };
  }, [file]);

  useLayoutEffect(() => {
    if (!continuous && viewport.current) viewport.current.scrollTop = 0;
  }, [continuous, current, textOpen, viewport]);

  useEffect(() => {
    if (!textOpen || !document) return;
    let active = true;
    document.getPage(current).then(page => page.getTextContent()).then(content => {
      const text = content.items.flatMap(item => 'str' in item ? [item.str] : []).join(' ').trim();
      if (active) setPageText({page:current,text});
    }).catch(() => { if (active) setPageText({page:current,text:''}); });
    return () => { active = false; };
  }, [current,document,textOpen]);

  const shownTotal = progress && progress.total > 0 ? progress.total : 0;
  const percent = progress ? percentLoaded(progress.loaded, shownTotal) : 0;
  const loadedLabel = formatBytes(progress?.loaded ?? 0, profile.locale);
  const totalLabel = formatBytes(shownTotal, profile.locale);
  const loadingMeta = progress ? (shownTotal
    ? t('pdfLoadingProgress', {loaded: loadedLabel, total: totalLabel, percent})
    : t('pdfLoadingBytesUnknown', {loaded: loadedLabel})) : undefined;
  const waitingFirstPage = Boolean(document) && !textOpen && !continuous && paintedPage === undefined;

  return <div className="pdf-pages">
    <div ref={viewport} className="reader-viewport pdf-viewport" data-reading-scroll="" data-layout={layout}
      onScroll={track} onPointerDown={startPointerSwipe} onPointerUp={endPointerSwipe}
      onPointerCancel={() => { swipeStart.current = undefined; }}
      onTouchStart={startTouchSwipe} onTouchEnd={endTouchSwipe} onTouchCancel={cancelTouchSwipe}>
      {loadFailed ? <p className="error-text pdf-state" role="status">{t('pdfPageError')}</p> :
        !document && <PdfLoading t={t} percent={shownTotal ? percent : undefined} meta={loadingMeta} />}
      {textOpen && document && pageText?.page !== current &&
        <p className="pdf-text-pending text-document" data-preset={profile.preset} role="status">{t('opening')}</p>}
      {textOpen && pageText?.page === current && <article ref={documentRef} className="text-document pdf-text"
        data-preset={profile.preset} style={{fontSize:profile.size,lineHeight:profile.leading,maxWidth:profile.width+'ch'}}>
        {pageText.text ? <AnnotatedParagraph key={current} target={target.id} text={pageText.text} section={current-1}
          paragraph={0} {...{book,profile,update,t}} /> : <p>{t('noPageText')}</p>}
      </article>}
      {!textOpen && document && (continuous
        ? Array.from({length:pageCount}, (_, i) => <PdfCanvas key={i + 1} {...{document,ratio,dark,lite,t}}
            page={i + 1} lazy preset={profile.preset} />)
        : <div className="pdf-page-stack">
            {(previousCanvas === undefined ? [current] : [previousCanvas, current]).map(number =>
              <div key={number} className="pdf-page-layer" data-pending={number === current && previousCanvas !== undefined}
                aria-hidden={number !== current || undefined} data-direction={flipDirection.current}>
                <PdfCanvas {...{document,ratio,dark,lite,t}} page={number} lazy={false} preset={profile.preset}
                  onSettled={number === current ? setPaintedPage : undefined} />
              </div>)}
          </div>)}
      {waitingFirstPage && <div className="pdf-loading-overlay">
        <PdfLoading t={t} percent={shownTotal ? percent : undefined} meta={loadingMeta} />
      </div>}
    </div>
    {pageCount > 0 && <form className="pdf-pagination reader-pagination" onSubmit={event => {
      event.preventDefault();
      const number = Number(new FormData(event.currentTarget).get('page'));
      if (Number.isInteger(number) && number >= 1 && number <= pageCount) {
        setEditedPage(undefined);
        turnToPage(number);
      }
    }}>
      <button type="button" className="icon-button" disabled={current === 1} aria-label={t('previousPdfPage')} title={t('previousPdfPage')}
        onClick={() => { setEditedPage(undefined); turnToPage(current - 1); }}><Icon name="left" /></button>
      <div className="pdf-page-entry">
        <label className="reader-page-count">
          <span>{t('pageNumberLabel')}</span>
          <input name="page" type="number" inputMode="numeric" enterKeyHint="go" min="1" max={pageCount} required
            value={inputValue} aria-label={t('pdfPageNumber')}
            onChange={event => setEditedPage({from:current,value:event.target.value})} />
          <span>{t('pageTotal', {count:pageCount})}</span>
        </label>
        <button className="button primary pdf-page-go" type="submit" disabled={!pageChanged}
          aria-hidden={!pageChanged} data-visible={pageChanged}>
          {t('goPage')}<Icon name="arrow" />
        </button>
      </div>
      <button type="button" className="icon-button" disabled={current === pageCount} aria-label={t('nextPdfPage')} title={t('nextPdfPage')}
        onClick={() => { setEditedPage(undefined); turnToPage(current + 1); }}><Icon name="right" /></button>
    </form>}
  </div>;
}
