import { useState } from 'react';
import { Icon } from './icons';
import type { Translate } from './i18n';
import { downloadReadingExport } from './readingExport';
import { locales, presets, readingDefaults, type Locale, type Profile } from './storage';

export const languageNames = { ru: 'Русский', en: 'English', 'hy-AM': 'Հայերեն' };

export function ReadingSettings({ profile, update, t, textControls = true }: {
  profile: Profile; update: (patch: Partial<Profile>) => void; t: Translate; textControls?: boolean;
}) {
  function choose(preset: Profile['preset']) {
    update(preset === 'original' ? { preset, darkPdf: false } : { preset });
  }

  return <div className="settings-controls">
    {textControls && <>
    <label>{t('textSize')} · {profile.size} px<input type="range" min="16" max="32" value={profile.size} onChange={event => update({ size: Number(event.target.value) })} /></label>
    <label>{t('lineHeight')}<select value={profile.leading} onChange={(event) => update({ leading: Number(event.target.value) })}>
      {[1.2, 1.4, 1.6, 1.8, 2].map((value) => <option key={value} value={value}>{new Intl.NumberFormat(profile.locale).format(value)}</option>)}
    </select></label>
    <label>{t('lineWidth')}<select value={profile.width} onChange={(event) => update({ width: Number(event.target.value) })}>
      {[40, 55, 65, 75].map((width) => <option key={width}>{width}</option>)}
    </select></label>
    </>}
    <label>{t('preset')}<select value={profile.preset} onChange={event => choose(event.target.value as Profile['preset'])}>
      {presets.map(preset => <option key={preset} value={preset}>{t(preset)}</option>)}
    </select></label>
    <button className="button" onClick={() => update({ ...readingDefaults, darkPdf: false })}>{t('reset')}</button>
  </div>;
}

function ReadingExport({ profile, available, t }: { profile: Profile; available: boolean; t: Translate }) {
  const [status, setStatus] = useState<'exportReady' | 'exportFailed'>();

  function download() {
    try {
      downloadReadingExport(profile);
      setStatus('exportReady');
    } catch {
      setStatus('exportFailed');
    }
  }

  return <>
    <button type="button" className="button reading-export" disabled={!available}
      aria-describedby="reading-export-hint" onClick={download}>
      <Icon name="download" />{t('exportReading')}
    </button>
    <p id="reading-export-hint" className="muted">{t(available ? 'exportReadingHint' : 'exportUnavailable')}</p>
    <div role="status" className={status === 'exportFailed' ? 'error-text reading-export-status' : 'muted reading-export-status'}>
      {status && t(status)}
    </div>
  </>;
}

export function Settings({ profile, profileReadable, update, t }: {
  profile: Profile; profileReadable: boolean; update: (patch: Partial<Profile>) => void; t: Translate;
}) {
  return <>
    <h1 className="page-title">{t('settings')}</h1>
    <div className="settings-grid">
      <section className="panel">
        <h2>{t('appearance')}</h2>
        <fieldset><legend>{t('theme')}</legend>
          <div className="segmented">{(['system', 'light', 'dark'] as const).map((theme) => <label key={theme}>
            <input type="radio" name="theme" checked={profile.theme === theme} onChange={() => update({ theme })} />
            <span>{t(theme)}</span>
          </label>)}</div>
        </fieldset>
        <label>{t('language')}<select value={profile.locale} onChange={(event) => update({ locale: event.target.value as Locale })}>
          {locales.map((locale) => <option key={locale} lang={locale} value={locale}>{languageNames[locale]}</option>)}
        </select></label>
      </section>
      <section className="panel"><h2>{t('reading')}</h2>
        <ReadingSettings {...{ profile, update, t }} />
        <label className="check"><input type="checkbox" checked={profile.lite} onChange={(event) => update({ lite: event.target.checked })} />{t('lite')}</label>
        <p className="muted">{t('liteHint')}</p>
      </section>
      <section className="panel">
        <h2>{t('storage')}</h2><p className="muted">{t('storageHint')}</p>
        <ReadingExport profile={profile} available={profileReadable} t={t} />
      </section>
    </div>
  </>;
}
