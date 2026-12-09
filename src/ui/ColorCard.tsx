import { useTranslation } from 'react-i18next';
import { useApp } from '../state/store';

/** The active series' line colour picked with the eyedropper, and how loosely it matches. */
export function ColorCard() {
  const { t } = useTranslation();
  const tool = useApp(s => s.tool);
  const detect = useApp(s => s.history.present.series.find(q => q.id === s.activeSeriesId)?.detect);
  const maskCount = useApp(s => s.maskCount);
  const setTolerance = useApp(s => s.setTolerance);
  if (tool !== 'eyedropper' && tool !== 'auto') return null;
  return (
    <section className="part-card" data-testid="color-card" aria-label={t('color.title')}>
      <h2>{t('color.title')}</h2>
      {!detect ? (
        <p className="muted hint">{t('color.pick')}</p>
      ) : (
        <>
          <p className="color-row">
            <span className="color-swatch" role="img" aria-label={t('color.swatch')} style={{ background: detect.color }} />
            <code>{detect.color}</code>
          </p>
          <label className="slider-row">
            <span>{t('color.tolerance')}</span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              aria-label={t('color.tolerance')}
              value={detect.tolerance}
              onChange={e => setTolerance(Number(e.target.value))}
            />
            <output>{detect.tolerance}</output>
          </label>
          {maskCount !== null && <p className="muted">{t('color.matches', { count: maskCount })}</p>}
          <p className="muted hint">{t('color.pick')}</p>
        </>
      )}
    </section>
  );
}
