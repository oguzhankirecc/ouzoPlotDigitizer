import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { Part, Series } from '../core/types';
import { useApp } from '../state/store';

function partSummary(t: TFunction, part: Part): string {
  const type = t(`part.${part.type}`);
  return part.type === 'points'
    ? t('part.summaryCount', { type, count: part.points.length })
    : t('part.summaryN', { type, n: part.n });
}

function SeriesRow({ s, active }: { s: Series; active: boolean }) {
  const { t } = useTranslation();
  const setActiveSeries = useApp(x => x.setActiveSeries);
  const setSeriesProps = useApp(x => x.setSeriesProps);
  const setSeriesLocked = useApp(x => x.setSeriesLocked);
  const deleteSeries = useApp(x => x.deleteSeries);
  const [editing, setEditing] = useState<string | null>(null);

  const finish = (save: boolean) => {
    const name = editing?.trim();
    if (save && name) setSeriesProps(s.id, { name });
    setEditing(null);
  };
  const remove = () => {
    if (s.parts.length > 0 && !window.confirm(t('confirm.deleteSeries', { name: s.name }))) return;
    deleteSeries(s.id);
  };

  return (
    <li className={`series-row${active ? ' active' : ''}`} data-testid="series-row" aria-current={active ? 'true' : undefined}>
      <input
        type="color"
        aria-label={t('panel.color')}
        value={s.color}
        onChange={e => setSeriesProps(s.id, { color: e.target.value })}
      />
      {editing !== null ? (
        <input
          className="series-name-input"
          aria-label={t('panel.rename')}
          autoFocus
          value={editing}
          onChange={e => setEditing(e.target.value)}
          onBlur={() => finish(true)}
          onKeyDown={e => {
            if (e.key === 'Enter') finish(true);
            else if (e.key === 'Escape') finish(false);
          }}
        />
      ) : (
        <span className="series-name" onClick={() => setActiveSeries(s.id)} onDoubleClick={() => setEditing(s.name)}>
          {s.name}
        </span>
      )}
      <button
        type="button"
        className="icon"
        aria-label={t(s.visible ? 'panel.hide' : 'panel.show')}
        title={t(s.visible ? 'panel.hide' : 'panel.show')}
        aria-pressed={!s.visible}
        onClick={() => setSeriesProps(s.id, { visible: !s.visible })}
      >
        {s.visible ? '◉' : '○'}
      </button>
      <button
        type="button"
        className="icon lock"
        aria-label={t(s.locked ? 'panel.unlock' : 'panel.lock')}
        title={t(s.locked ? 'panel.unlock' : 'panel.lock')}
        aria-pressed={s.locked}
        onClick={() => setSeriesLocked(s.id, !s.locked)}
      >
        {s.locked ? '🔒' : '🔓'}
      </button>
      <button type="button" className="icon" aria-label={t('panel.delete')} title={t('panel.delete')} onClick={remove}>×</button>
    </li>
  );
}

export function LeftPanel() {
  const { t } = useTranslation();
  const series = useApp(s => s.history.present.series);
  const activeId = useApp(s => s.activeSeriesId);
  const selection = useApp(s => s.selection);
  const addSeries = useApp(s => s.addSeries);
  const select = useApp(s => s.select);
  const deletePartAt = useApp(s => s.deletePartAt);
  const setPartHidden = useApp(s => s.setPartHidden);
  const active = series.find(s => s.id === activeId);
  const panelOpen = useApp(s => s.panelOpen);

  return (
    <aside className={`leftpanel${panelOpen ? ' open' : ''}`} data-tour="series">
      <h2 className="panel-label">{t('panel.series')}</h2>
      {series.length === 0 && <p className="muted">{t('panel.noSeries')}</p>}
      <ul className="series-list">
        {series.map(s => <SeriesRow key={s.id} s={s} active={s.id === activeId} />)}
      </ul>
      <button type="button" className="add-series" onClick={() => addSeries(t('panel.seriesName', { n: series.length + 1 }))}>
        {t('panel.newSeries')}
      </button>
      {active && active.parts.length > 0 && (
        <>
          <h2 className="panel-label parts-label">{t('panel.parts')}</h2>
          <ul className="part-list">
            {active.parts.map(p => {
              const key = { seriesId: active.id, partId: p.id };
              const on = selection.parts.some(k => k.seriesId === active.id && k.partId === p.id);
              const summary = partSummary(t, p);
              return (
                <li key={p.id} className={`part-row${on ? ' selected' : ''}${p.hidden ? ' hidden' : ''}`} style={on ? { borderLeftColor: active.color } : undefined}>
                  <button
                    type="button"
                    className={`part-name${on ? ' selected' : ''}`}
                    aria-pressed={on}
                    disabled={!!p.hidden}
                    onClick={() => select({ parts: [key], vertices: [] }, 'replace')}
                  >
                    {summary}
                  </button>
                  <button
                    type="button"
                    className="icon"
                    aria-label={t(p.hidden ? 'panel.showPart' : 'panel.hidePart', { name: summary })}
                    title={t(p.hidden ? 'panel.showPart' : 'panel.hidePart', { name: summary })}
                    aria-pressed={!!p.hidden}
                    onClick={() => setPartHidden(key, !p.hidden)}
                  >
                    {p.hidden ? '○' : '◉'}
                  </button>
                  <button
                    type="button"
                    className="icon"
                    aria-label={t('panel.deletePart', { name: summary })}
                    title={t('panel.deletePart', { name: summary })}
                    onClick={() => deletePartAt(key)}
                  >
                    ×
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </aside>
  );
}
