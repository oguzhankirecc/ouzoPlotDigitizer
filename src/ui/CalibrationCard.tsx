import { SheetHandle } from './SheetHandle';
import { useTranslation } from 'react-i18next';
import {
  draftToCalibration, nextSlot, type CalDraft, type CalIssue, type CalSlot,
} from '../core/calibrationDraft';
import type { AxisScale } from '../core/types';
import { useApp } from '../state/store';

const label = (slot: CalSlot) => slot.toUpperCase();

/** The issue worth showing: placement is covered by the hint, and empty values only matter once all points are down. */
function shownIssue(d: CalDraft): CalIssue | null | 'ok' {
  const r = draftToCalibration(d);
  if (r.ok) return 'ok';
  const placing = nextSlot(d) !== null;
  return r.issues.find(i => i.code !== 'missingPoint' && !(placing && i.code === 'missingValue')) ?? null;
}

export function CalibrationCard() {
  const { t } = useTranslation();
  const draft = useApp(s => s.calDraft);
  const setCalValue = useApp(s => s.setCalValue);
  const setCalScale = useApp(s => s.setCalScale);
  const commitCal = useApp(s => s.commitCal);
  const resetCal = useApp(s => s.resetCal);
  const setTool = useApp(s => s.setTool);
  if (!draft) return null;

  const next = nextSlot(draft);
  const issue = shownIssue(draft);
  const issueText = (i: CalIssue) =>
    'slot' in i ? t(`cal.issue.${i.code}`, { slot: label(i.slot) })
      : 'axis' in i ? t(`cal.issue.${i.code}`, { axis: i.axis.toUpperCase() })
        : t('cal.issue.degenerate');

  const row = (slot: CalSlot) => (
    <div className="cal-row" key={slot}>
      <span className={`cal-slot cal-${slot[0]}`}>{label(slot)}</span>
      <input
        type="text"
        inputMode="decimal"
        aria-label={t('cal.valueLabel', { slot: label(slot) })}
        value={draft.values[slot]}
        onChange={e => setCalValue(slot, e.target.value)}
        onBlur={commitCal}
        onKeyDown={e => { if (e.key === 'Enter') commitCal(); }}
      />
      <span className="cal-placed">{draft.points[slot] ? `● ${t('cal.placed')}` : `○ ${t('cal.notPlaced')}`}</span>
    </div>
  );
  const axis = (a: 'x' | 'y') => (
    <fieldset className="cal-axis">
      <legend>{t(a === 'x' ? 'cal.xAxis' : 'cal.yAxis')}</legend>
      {row(`${a}1`)}
      {row(`${a}2`)}
      <select
        aria-label={t(a === 'x' ? 'cal.xAxis' : 'cal.yAxis')}
        value={draft.scale[a]}
        onChange={e => setCalScale(a, e.target.value as AxisScale)}
      >
        <option value="linear">{t('cal.linear')}</option>
        <option value="log">{t('cal.log')}</option>
      </select>
    </fieldset>
  );

  return (
    <section className="cal-card" data-testid="cal-card" aria-label={t('cal.title')}>
      <SheetHandle />
      <h2>{t('cal.title')}</h2>
      <p className="cal-hint">{next ? t('cal.place', { slot: label(next) }) : t('cal.adjust')}</p>
      {axis('x')}
      {axis('y')}
      {issue === 'ok' && <p className="cal-ok">{t('cal.applied')}</p>}
      {issue && issue !== 'ok' && <p className="cal-issue">{issueText(issue)}</p>}
      <div className="cal-actions">
        <button type="button" onClick={resetCal}>{t('cal.reset')}</button>
        <button type="button" className="primary" onClick={() => setTool('select')}>{t('cal.done')}</button>
      </div>
    </section>
  );
}
