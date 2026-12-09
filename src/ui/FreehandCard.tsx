import { useTranslation } from 'react-i18next';
import { controlCountFor } from '../core/freehand';
import { useApp } from '../state/store';

/** Smoothing of freehand strokes: how many control points a drawn curve keeps. */
export function FreehandCard() {
  const { t } = useTranslation();
  const tool = useApp(s => s.tool);
  const smoothing = useApp(s => s.smoothing);
  const setSmoothing = useApp(s => s.setSmoothing);
  if (tool !== 'freehand') return null;
  return (
    <section className="part-card" data-testid="freehand-card" aria-label={t('freehand.title')}>
      <h2>{t('freehand.title')}</h2>
      <label className="slider-row">
        <span>{t('freehand.smoothing')}</span>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          aria-label={t('freehand.smoothing')}
          value={smoothing}
          onChange={e => setSmoothing(Number(e.target.value))}
        />
      </label>
      <p className="muted">{t('freehand.controls', { count: controlCountFor(smoothing) })}</p>
      <p className="muted hint">{t('freehand.hint')}</p>
    </section>
  );
}
