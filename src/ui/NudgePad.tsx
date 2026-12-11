import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isEmptySelection } from '../state/selection';
import { useApp } from '../state/store';

const DIRS = [
  { key: 'up', glyph: '▲', d: [0, -1] },
  { key: 'left', glyph: '◀', d: [-1, 0] },
  { key: 'right', glyph: '▶', d: [1, 0] },
  { key: 'down', glyph: '▼', d: [0, 1] },
] as const;

/** On-screen arrows: the keyboard's arrow keys for touch screens (1 image px a press, ×10 when switched on). */
export function NudgePad() {
  const { t } = useTranslation();
  const on = useApp(s => s.nudgePad);
  const hasTarget = useApp(s => (s.calDraft !== null && s.selectedCal !== null) || !isEmptySelection(s.selection));
  const [fast, setFast] = useState(false);
  const nudgeCal = useApp(s => s.nudgeCal);
  const nudgeSelection = useApp(s => s.nudgeSelection);
  const scale = useApp(s => s.viewport.scale);
  const calTarget = useApp(s => s.calDraft !== null && s.selectedCal !== null);
  const hasImage = useApp(s => s.decoded !== null);
  if (!on || !hasImage) return null;
  const press = (d: readonly [number, number]) => {
    const step = (fast ? 10 : 1) / scale;
    if (calTarget) nudgeCal(d[0] * step, d[1] * step);
    else nudgeSelection(d[0] * step, d[1] * step);
  };
  return (
    <div className="nudge-pad" role="group" aria-label={t('nudge.title')} data-testid="nudge-pad">
      {DIRS.map(x => (
        <button key={x.key} type="button" className={`nudge-${x.key}`} disabled={!hasTarget} aria-label={t(`nudge.${x.key}`)} onClick={() => press(x.d)}>{x.glyph}</button>
      ))}
      {!hasTarget && <span className="nudge-hint">{t('nudge.hint')}</span>}
      <button type="button" className="nudge-fast" aria-pressed={fast} onClick={() => setFast(f => !f)}>×10</button>
    </div>
  );
}
