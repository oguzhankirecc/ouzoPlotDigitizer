import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isJointKindAllowed, jointAt } from '../core/joints';
import { selectionParts } from '../state/selection';
import { useApp } from '../state/store';

/** Settings of the one selected part. */
export function PartCard() {
  const { t } = useTranslation();
  const project = useApp(s => s.history.present);
  const selection = useApp(s => s.selection);
  const tool = useApp(s => s.tool);
  const setPartN = useApp(s => s.setPartN);
  const setPartDetached = useApp(s => s.setPartDetached);
  const splitJointAt = useApp(s => s.splitJointAt);
  const setJointKindAt = useApp(s => s.setJointKindAt);
  const setSeriesOrder = useApp(s => s.setSeriesOrder);
  const reverseParts = useApp(s => s.reverseParts);
  const keys = selectionParts(selection);
  const key = keys.length === 1 ? keys[0] : null;
  const series = key ? project.series.find(s => s.id === key.seriesId) : undefined;
  const part = key ? series?.parts.find(p => p.id === key.partId) : undefined;
  const n = part && part.type !== 'points' ? part.n : null;
  if (!key || !series || !part || tool === 'calibrate') return null;
  const detached = part.type !== 'points' && part.detached !== null;

  return (
    <section className="part-card" data-testid="part-card" aria-label={t(`part.${part.type}`)}>
      <h2>{t(`part.${part.type}`)}</h2>
      {n === null ? (
        <p className="muted">{t('part.summaryCount', { type: t('part.points'), count: part.type === 'points' ? part.points.length : 0 })}</p>
      ) : (
        <div className="n-row">
          <button type="button" aria-label={t('part.nLess')} title={t('part.nLess')} disabled={detached} onClick={() => setPartN(key, n - 1)}>−</button>
          {/* Keyed by the value so the box restarts from the part's N after every change. */}
          <NInput key={`${part.id}:${n}`} n={n} disabled={detached} label={t('part.n')} onCommit={v => setPartN(key, v)} />
          <button type="button" aria-label={t('part.nMore')} title={t('part.nMore')} disabled={detached} onClick={() => setPartN(key, n + 1)}>+</button>
        </div>
      )}
      {part.type !== 'points' && (
        <>
          <label className="check-row">
            <input
              type="checkbox"
              checked={detached}
              onChange={e => setPartDetached(key, e.target.checked, () => window.confirm(t('confirm.discardDetached')))}
            />
            {t('part.detached')}
          </label>
          {(['start', 'end'] as const).map(end => {
            const joint = jointAt(series, [part.id, end]);
            const other = joint && series.parts.find(q => q.id === (joint.a[0] === part.id ? joint.b[0] : joint.a[0]));
            const locked = detached || (other !== undefined && other.type !== 'points' && other.detached !== null);
            return (
              <div key={end} role="group" aria-label={t(`joint.${end}`)} className="joint-row">
                <span className="muted">{t(`joint.${end}`)}</span>
                {!joint ? <span className="muted">{t('joint.none')}</span> : (
                  <div className="joint-controls">
                    {(['corner', 'tangent'] as const).map(kind => (
                      <button
                        key={kind}
                        type="button"
                        aria-pressed={joint.kind === kind}
                        disabled={locked || !isJointKindAllowed(series, joint.a, joint.b, kind)}
                        onClick={() => setJointKindAt(key, end, kind)}
                      >
                        {t(`joint.${kind}`)}
                      </button>
                    ))}
                    <button type="button" onClick={() => splitJointAt(key, end)}>{t('joint.split')}</button>
                    {locked && <span className="muted">{t('joint.locked')}</span>}
                  </div>
                )}
              </div>
            );
          })}
        </>
      )}
      <label className="value-row">
        <span>{t('part.order')}</span>
        <select value={series.order} onChange={e => setSeriesOrder(series.id, e.target.value as 'x' | 'path')}>
          <option value="x">{t('part.orderX')}</option>
          <option value="path">{t('part.orderPath')}</option>
        </select>
      </label>
      <button type="button" className="reverse" onClick={() => reverseParts([key])}>{t('part.reverse')}</button>
      {part.type === 'spline' && !detached && <p className="muted hint">{t('part.insertHint')}</p>}
    </section>
  );
}

/** Text box for N: accepts whole numbers only; anything else springs back to the current value. */
export function NInput(props: { n: number; label: string; disabled?: boolean; onCommit: (n: number) => void }) {
  const [text, setText] = useState(String(props.n));
  const commit = () => {
    const v = text.trim();
    if (/^\d+$/.test(v) && Number(v) !== props.n) props.onCommit(Number(v));
    setText(String(props.n));
  };
  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label={props.label}
      disabled={props.disabled}
      value={text}
      onChange={e => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={e => { if (e.key === 'Enter') commit(); }}
    />
  );
}
