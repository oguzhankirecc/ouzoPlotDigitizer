import { useTranslation } from 'react-i18next';
import { DEFAULT_EXTRACT_N } from '../core/detect';
import type { ExtractMode } from '../core/types';
import { useApp } from '../state/store';
import { NInput } from './PartCard';

/** Auto extraction of the active series' line colour: mode, N, search area, run. */
export function AutoCard() {
  const { t } = useTranslation();
  const tool = useApp(s => s.tool);
  const detect = useApp(s => s.history.present.series.find(q => q.id === s.activeSeriesId)?.detect);
  const result = useApp(s => (s.extractResult && s.extractResult.present === s.history.present ? s.extractResult : null));
  const setExtractMode = useApp(s => s.setExtractMode);
  const setExtractN = useApp(s => s.setExtractN);
  const clearArea = useApp(s => s.clearArea);
  const extract = useApp(s => s.extract);
  if (tool !== 'auto') return null;
  const mode = detect?.mode ?? 'curve';
  const n = detect?.n ?? DEFAULT_EXTRACT_N;
  const area = detect?.area ?? null;
  return (
    <section className="part-card" data-testid="auto-card" aria-label={t('auto.title')}>
      <h2>{t('auto.title')}</h2>
      <label className="value-row">
        <span>{t('auto.mode')}</span>
        <select aria-label={t('auto.mode')} disabled={!detect} value={mode} onChange={e => setExtractMode(e.target.value as ExtractMode)}>
          <option value="curve">{t('auto.modeCurve')}</option>
          <option value="raw">{t('auto.modeRaw')}</option>
          <option value="markers">{t('auto.modeMarkers')}</option>
        </select>
      </label>
      {mode === 'raw' && (
        <label className="value-row">
          <span>{t('auto.n')}</span>
          <NInput key={n} n={n} label={t('auto.n')} disabled={!detect} onCommit={setExtractN} />
        </label>
      )}
      <div className="value-row">
        <span>{t('auto.area')}</span>
        <span>
          {area ? t('auto.areaSize', { w: Math.round(area.width), h: Math.round(area.height) }) : t('auto.areaAll')}
          {area && <button type="button" className="link" onClick={clearArea}>{t('auto.clearArea')}</button>}
        </span>
      </div>
      <button type="button" className="primary" disabled={!detect} onClick={() => { void extract(); }}>{t('auto.run')}</button>
      {result && <p className="muted" role="status">{result.count > 0 ? t('auto.added', { count: result.count }) : t('auto.none')}</p>}
      <p className="muted hint">{t('auto.hint')}</p>
    </section>
  );
}
