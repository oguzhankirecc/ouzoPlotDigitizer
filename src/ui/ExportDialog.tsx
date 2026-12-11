import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { exportTextAtX, parseXList } from '../core/atX';
import { exportFileName, exportText, seriesDataPoints } from '../core/export';
import { currentProject, useApp, useAppStore } from '../state/store';
import { downloadText } from './download';

const PREVIEW_ROWS = 8;

/** Copy or download every series as a table. */
export function ExportDialog(props: { onClose: () => void }) {
  const { t } = useTranslation();
  const store = useAppStore();
  const project = useApp(s => s.history.present);
  const settings = useApp(s => s.exportSettings);
  const setSettings = useApp(s => s.setExportSettings);
  const ref = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  /** Sampling: along each curve (N points per part) or at typed x values. Not saved with the project. */
  const [mode, setMode] = useState<'curve' | 'x'>('curve');
  const [xText, setXText] = useState('');

  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') props.onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [props]);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(id);
  }, [copied]);

  const full = useMemo(() => ({ ...project, export: settings }), [project, settings]);
  const hasPoints = useMemo(
    () => project.calibration !== null && project.series.some(s => seriesDataPoints(project, s.id).length > 0),
    [project],
  );
  const xs = useMemo(() => parseXList(xText), [xText]);
  const atX = mode === 'x';
  /** The text for a target in the chosen sampling, plus what the x reading found (null along curves). */
  const build = (target: 'clipboard' | 'csv', p = full, s = settings) => {
    if (!atX) return { text: exportText(p, s, target), stats: null };
    if (!xs.ok) return { text: '', stats: null };
    const r = exportTextAtX(p, s, target, xs.xs);
    return { text: r.text, stats: r };
  };
  const preview = useMemo(
    () => (project.calibration === null || (atX && !xs.ok) || (!atX && !hasPoints) ? null : build('clipboard')),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [project, atX, xs, hasPoints, full, settings],
  );
  const lines = preview ? preview.text.split('\r\n') : [];
  const issue = project.calibration === null ? 'export.needCalibration'
    : atX ? (xs.ok ? (project.series.length === 0 ? 'export.noData' : null) : `export.x.${xs.issue}`)
    : hasPoints ? null : 'export.noData';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(build('clipboard').text);
      setCopied(true);
    } catch {
      store.getState().setError('error.clipboardFailed');
    }
  };
  const csv = () => {
    const name = exportFileName(project.image?.name ?? null, 'csv');
    const st = store.getState();
    downloadText(name, `﻿${build('csv', currentProject(st), st.exportSettings).text}`, 'text/csv;charset=utf-8');
  };

  // Rendered in <body>: inside the top bar it would inherit the bar's light text and button styles.
  return createPortal(
    <div className="modal-backdrop">
      <div ref={ref} className="modal" role="dialog" aria-modal="true" aria-label={t('export.title')} data-modal tabIndex={-1}>
        <h2>{t('export.title')}</h2>
        <label className="value-row">
          <span>{t('export.sampling')}</span>
          <select aria-label={t('export.sampling')} value={mode} onChange={e => setMode(e.target.value as 'curve' | 'x')}>
            <option value="curve">{t('export.samplingCurve')}</option>
            <option value="x">{t('export.samplingX')}</option>
          </select>
        </label>
        {atX && (
          <label className="x-list">
            <span>{t('export.xValues')}</span>
            <textarea
              rows={2}
              value={xText}
              placeholder={t('export.xPlaceholder')}
              aria-label={t('export.xValues')}
              onChange={e => setXText(e.target.value)}
            />
            <span className="muted hint">{t('export.xHelp')}</span>
          </label>
        )}
        <label className="value-row">
          <span>{t('export.layout')}</span>
          <select value={settings.layout} onChange={e => setSettings({ layout: e.target.value as 'wide' | 'long' })}>
            <option value="wide">{t('export.layoutWide')}</option>
            <option value="long">{t('export.layoutLong')}</option>
          </select>
        </label>
        <label className="value-row">
          <span>{t('export.decimal')}</span>
          <select value={settings.decimal} onChange={e => setSettings({ decimal: e.target.value as '.' | ',' })}>
            <option value=".">{t('export.decimalDot')}</option>
            <option value=",">{t('export.decimalComma')}</option>
          </select>
        </label>
        <DigitsInput key={settings.digits} value={settings.digits} label={t('export.digits')} onCommit={d => setSettings({ digits: d })} />
        {issue ? <p className="warn" role="status">{t(issue, { token: !xs.ok ? xs.token : undefined })}</p> : (
          <>
            <p className="panel-label">{t('export.preview')} · {t('export.rows', { count: atX ? lines.length - 1 : lines.length })}</p>
            <pre data-testid="export-preview">{lines.slice(0, PREVIEW_ROWS).join('\n')}</pre>
            {preview?.stats && preview.stats.empty > 0 && <p className="muted" role="status">{t('export.xEmpty', { count: preview.stats.empty })}</p>}
            {preview?.stats && preview.stats.multi > 0 && (
              <p className="muted" role="status">{t(settings.layout === 'wide' ? 'export.xMultiWide' : 'export.xMultiLong', { count: preview.stats.multi })}</p>
            )}
          </>
        )}
        <div className="modal-actions">
          <button type="button" disabled={issue !== null} onClick={() => void copy()}>{copied ? t('export.copied') : t('export.copy')}</button>
          <button type="button" disabled={issue !== null} onClick={csv}>{t('export.csv')}</button>
          <span className="spacer" />
          <button type="button" onClick={props.onClose}>{t('export.close')}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Whole-number box: anything else springs back to the current value; the store clamps the range. */
function DigitsInput(props: { value: number; label: string; onCommit: (n: number) => void }) {
  const [text, setText] = useState(String(props.value));
  const commit = () => {
    const v = text.trim();
    if (/^\d+$/.test(v) && Number(v) !== props.value) props.onCommit(Number(v));
    setText(String(props.value));
  };
  return (
    <label className="value-row">
      <span>{props.label}</span>
      <input
        type="text"
        inputMode="numeric"
        aria-label={props.label}
        value={text}
        onChange={e => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={e => { if (e.key === 'Enter') commit(); }}
      />
    </label>
  );
}
