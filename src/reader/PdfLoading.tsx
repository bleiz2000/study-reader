import type { Translate } from '../i18n';

export function PdfLoading({ t, percent, meta }: { t: Translate; percent?: number; meta?: string }) {
  const measured = percent !== undefined;
  return <div className="pdf-loading">
    <p className="pdf-loading-title" role="status">{t('opening')}</p>
    <div className="pdf-progress" role="progressbar" aria-label={t('opening')}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={measured ? percent : undefined}
      aria-valuetext={meta}>
      <span data-indeterminate={!measured} style={measured ? {width: percent + '%'} : undefined} />
    </div>
    {meta && <p className="pdf-loading-meta">{meta}</p>}
    <p className="pdf-loading-hint">{t('pdfLoadingHint')}</p>
  </div>;
}
