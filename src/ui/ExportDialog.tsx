import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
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
  const lines = useMemo(() => (hasPoints ? exportText(full, settings, 'clipboard').split('\r\n') : []), [hasPoints, full, settings]);
  const issue = project.calibration === null ? 'export.needCalibration' : hasPoints ? null : 'export.noData';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(exportText(full, settings, 'clipboard'));
      setCopied(true);
    } catch {
      store.getState().setError('error.clipboardFailed');
    }
  };
  const csv = () => {
    const name = exportFileName(project.image?.name ?? null, 'csv');
    downloadText(name, `﻿${exportText(currentProject(store.getState()), store.getState().exportSettings, 'csv')}`, 'text/csv;charset=utf-8');
  };

  // Rendered in <body>: inside the top bar it would inherit the bar's light text and button styles.
  return createPortal(
    <div className="modal-backdrop">
      <div ref={ref} className="modal" role="dialog" aria-modal="true" aria-label={t('export.title')} data-modal tabIndex={-1}>
        <h2>{t('export.title')}</h2>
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
        {issue ? <p className="warn" role="status">{t(issue)}</p> : (
          <>
            <p className="panel-label">{t('export.preview')} · {t('export.rows', { count: lines.length })}</p>
            <pre data-testid="export-preview">{lines.slice(0, PREVIEW_ROWS).join('\n')}</pre>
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
