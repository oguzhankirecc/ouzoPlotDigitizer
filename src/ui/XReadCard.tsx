import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { parseXList, seriesAtX } from '../core/atX';
import { formatNumber } from '../core/export';
import { useApp } from '../state/store';

/** "Read at x": type an x, see each series' y there; a guide line is drawn at that x on the canvas. */
export function XReadCard() {
  const { t } = useTranslation();
  const open = useApp(s => s.readXOpen);
  const project = useApp(s => s.history.present);
  const setOpen = useApp(s => s.setReadXOpen);
  const setGuideX = useApp(s => s.setGuideX);
  const settings = useApp(s => s.exportSettings);
  const [text, setText] = useState('');
  const parsed = useMemo(() => parseXList(text), [text]);
  const x = parsed.ok && parsed.xs.length === 1 ? parsed.xs[0] : null;
  const rows = useMemo(() => {
    if (x === null || !project.calibration) return [];
    return project.series.filter(s => s.parts.length > 0).map(s => ({ s, ys: seriesAtX(project, s.id, x) }));
  }, [project, x]);
  if (!open || !project.calibration) return null;
  const fmt = (n: number) => formatNumber(n, settings.digits, settings.decimal);

  return (
    <section className="part-card" data-testid="readx-card" aria-label={t('readx.title')}>
      <h2>{t('readx.title')}</h2>
      <input
        type="text"
        inputMode="decimal"
        autoFocus
        aria-label={t('readx.x')}
        placeholder={t('readx.placeholder')}
        value={text}
        onChange={e => {
          setText(e.target.value);
          const r = parseXList(e.target.value);
          setGuideX(r.ok && r.xs.length === 1 ? r.xs[0] : null);
        }}
      />
      {text.trim() !== '' && x === null && <p className="muted">{t(parsed.ok ? 'readx.single' : `export.x.${parsed.issue}`, { token: parsed.ok ? undefined : parsed.token })}</p>}
      {x !== null && rows.length === 0 && <p className="muted">{t('export.noData')}</p>}
      <ul className="readx-list" data-testid="readx-results">
        {rows.map(({ s, ys }) => (
          <li key={s.id}>
            <span className="swatch" style={{ background: s.color }} />
            <span className="series-name">{s.name}</span>
            <span data-testid="readx-y">{ys.length ? ys.map(fmt).join(' ; ') : t('readx.none')}</span>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => { setOpen(false); setText(''); }}>{t('export.close')}</button>
    </section>
  );
}
