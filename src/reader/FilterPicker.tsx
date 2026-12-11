import { presets, type Profile } from '../storage';
import type { Translate } from '../i18n';

export function FilterPicker({t, profile, choose}: {t: Translate; profile: Profile; choose: (value: Profile['preset']) => void}) {
  return <div className="reader-popover filter-popover" aria-label={t('preset')}>
    <div className="filter-options">{presets.map(preset =>
      <button key={preset} className="filter-option" type="button" aria-pressed={profile.preset === preset} onClick={() => choose(preset)}>
        <span className="filter-preview" data-filter={preset} aria-hidden="true"><i /><b /></span><span>{t(preset)}</span>
      </button>
    )}</div>
  </div>;
}
