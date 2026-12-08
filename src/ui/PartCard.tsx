import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { selectionParts } from '../state/selection';
import { useApp } from '../state/store';

/** Settings of the one selected part. */
export function PartCard() {
  const { t } = useTranslation();
  const project = useApp(s => s.history.present);
  const selection = useApp(s => s.selection);
  const tool = useApp(s => s.tool);
  const setPartN = useApp(s => s.setPartN);
  const keys = selectionParts(selection);
  const key = keys.length === 1 ? keys[0] : null;
  const part = key ? project.series.find(s => s.id === key.seriesId)?.parts.find(p => p.id === key.partId) : undefined;
  const n = part && part.type !== 'points' ? part.n : null;
  if (!key || !part || tool === 'calibrate') return null;

  return (
    <section className="part-card" data-testid="part-card" aria-label={t(`part.${part.type}`)}>
      <h2>{t(`part.${part.type}`)}</h2>
      {n === null ? (
        <p className="muted">{t('part.summaryCount', { type: t('part.points'), count: part.type === 'points' ? part.points.length : 0 })}</p>
      ) : (
        <div className="n-row">
          <button type="button" aria-label={t('part.nLess')} title={t('part.nLess')} onClick={() => setPartN(key, n - 1)}>−</button>
          {/* Keyed by the value so the box restarts from the part's N after every change. */}
          <NInput key={`${part.id}:${n}`} n={n} label={t('part.n')} onCommit={v => setPartN(key, v)} />
          <button type="button" aria-label={t('part.nMore')} title={t('part.nMore')} onClick={() => setPartN(key, n + 1)}>+</button>
        </div>
      )}
    </section>
  );
}

/** Text box for N: accepts whole numbers only; anything else springs back to the current value. */
function NInput(props: { n: number; label: string; onCommit: (n: number) => void }) {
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
      value={text}
      onChange={e => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={e => { if (e.key === 'Enter') commit(); }}
    />
  );
}
