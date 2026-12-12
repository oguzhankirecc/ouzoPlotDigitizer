import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DEFAULT_EXTRACT_N } from '../core/detect';
import type { ExtractMode } from '../core/types';
import { BRUSH_MAX, BRUSH_MIN, useApp } from '../state/store';
import { ExtractAllDialog } from './ExtractAllDialog';
import { NInput } from './PartCard';

/** Auto extraction of the active series' line colour: mode, N, search area, run. */
export function AutoCard() {
  const { t } = useTranslation();
  const tool = useApp(s => s.tool);
  const detect = useApp(s => s.history.present.series.find(q => q.id === s.activeSeriesId)?.detect);
  const result = useApp(s => (s.extractResult && s.extractResult.present === s.history.present ? s.extractResult : null));
  const setExtractMode = useApp(s => s.setExtractMode);
  const setExtractN = useApp(s => s.setExtractN);
  const clearAreas = useApp(s => s.clearAreas);
  const removeLastArea = useApp(s => s.removeLastArea);
  const areaTool = useApp(s => s.areaTool);
  const setAreaTool = useApp(s => s.setAreaTool);
  const brushSize = useApp(s => s.brushSize);
  const setBrushSize = useApp(s => s.setBrushSize);
  const extract = useApp(s => s.extract);
  const preview = useApp(s => s.autoPreview);
  const addPreview = useApp(s => s.addPreview);
  const discardPreview = useApp(s => s.discardPreview);
  const hasPalette = useApp(s => s.palette.length > 0);
  const [allOpen, setAllOpen] = useState(false);
  if (tool !== 'auto') return null;
  const mode = detect?.mode ?? 'curve';
  const n = detect?.n ?? DEFAULT_EXTRACT_N;
  const count = detect?.areas?.length ?? 0;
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
        <span className="segmented" role="group" aria-label={t('auto.areaTool')}>
          <button type="button" aria-pressed={areaTool === 'rect'} onClick={() => setAreaTool('rect')}>{t('auto.rect')}</button>
          <button type="button" aria-pressed={areaTool === 'brush'} onClick={() => setAreaTool('brush')}>{t('auto.brush')}</button>
        </span>
      </div>
      {areaTool === 'brush' && (
        <label className="slider-row">
          <span>{t('auto.brushSize')}</span>
          <input type="range" min={BRUSH_MIN} max={BRUSH_MAX} value={brushSize} aria-label={t('auto.brushSize')} onChange={e => setBrushSize(Number(e.target.value))} />
          <output>{brushSize}</output>
        </label>
      )}
      <div className="area-summary" data-testid="area-summary">
        <span>{count > 0 ? t('auto.areaCount', { count }) : t('auto.areaAll')}</span>
        {count > 0 && <button type="button" className="link" onClick={removeLastArea}>{t('auto.removeLastArea')}</button>}
        {count > 0 && <button type="button" className="link" onClick={clearAreas}>{t('auto.clearAreas')}</button>}
      </div>
      <button type="button" className="primary" disabled={!detect} onClick={() => { void extract(); }}>{t('auto.run')}</button>
      <button type="button" disabled={!hasPalette} onClick={() => setAllOpen(true)}>{t('auto.runAll')}</button>
      {allOpen && <ExtractAllDialog onClose={() => setAllOpen(false)} />}
      {preview ? (
        <div className="auto-preview" data-testid="auto-preview">
          <p role="status">{t('auto.found', { count: preview.parts.length })}</p>
          <div className="auto-preview-actions">
            <button type="button" onClick={discardPreview}>{t('auto.discard')}</button>
            <button type="button" className="primary" onClick={addPreview}>{t('auto.addToSeries')}</button>
          </div>
        </div>
      ) : result && <p className="muted" role="status">{result.count === 0 ? t('auto.none') : result.added ? t('auto.added', { count: result.count }) : null}</p>}
      <p className="muted hint">{t('auto.hint')}</p>
    </section>
  );
}
