import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { likelyAxisColor, toHex } from '../core/color';
import { useApp } from '../state/store';

/** "Extract all colours": pick palette colours, run them one after another, see what each found. */
export function ExtractAllDialog(props: { onClose: () => void }) {
  const { t } = useTranslation();
  const palette = useApp(s => s.palette);
  const progress = useApp(s => s.extractAllProgress);
  const result = useApp(s => s.extractAllResult);
  const extractAll = useApp(s => s.extractAll);
  const cancel = useApp(s => s.cancelExtractAll);
  const clearResult = useApp(s => s.clearExtractAllResult);
  const axis = likelyAxisColor(palette);
  const [off, setOff] = useState<Set<string>>(() => new Set(axis ? [toHex(axis)] : []));
  const { onClose } = props;
  const close = () => { clearResult(); onClose(); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (progress) cancel(); else { clearResult(); onClose(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [progress, cancel, clearResult, onClose]);

  const chosen = palette.filter(c => !off.has(toHex(c)));
  return createPortal(
    <div className="modal-backdrop">
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="xall-title" data-modal>
        <h2 id="xall-title">{t('extractAll.title')}</h2>
        {progress ? (
          <>
            <p role="status" data-testid="xall-progress">{t('extractAll.progress', progress)}</p>
            <div className="modal-actions">
              <span className="spacer" />
              <button type="button" onClick={cancel}>{t('extractAll.cancel')}</button>
            </div>
          </>
        ) : result ? (
          <>
            <ul className="xall-list" data-testid="xall-result">
              {result.added.map(a => (
                <li key={a.name}>
                  <span className="swatch" style={{ background: a.color }} />
                  <span>{a.name}</span>
                  <span className="muted">{t('extractAll.parts', { count: a.count })}</span>
                </li>
              ))}
              {result.missed.map(c => (
                <li key={c}>
                  <span className="swatch" style={{ background: c }} />
                  <span className="muted">{t('extractAll.missed')}</span>
                </li>
              ))}
            </ul>
            {result.added.length === 0 && <p className="warn">{t('extractAll.noneFound')}</p>}
            <div className="modal-actions">
              <span className="spacer" />
              <button type="button" className="primary" onClick={close}>{t('export.close')}</button>
            </div>
          </>
        ) : (
          <>
            <p>{t('extractAll.body')}</p>
            <div className="xall-colors" role="group" aria-label={t('color.palette')}>
              {palette.map(c => {
                const hex = toHex(c);
                return (
                  <label key={hex} className="xall-color">
                    <input
                      type="checkbox"
                      checked={!off.has(hex)}
                      aria-label={hex}
                      onChange={e => setOff(prev => { const n = new Set(prev); if (e.target.checked) n.delete(hex); else n.add(hex); return n; })}
                    />
                    <span className="swatch" style={{ background: hex }} />
                    <span>{hex}</span>
                    {axis && toHex(axis) === hex && <span className="muted">{t('extractAll.axisHint')}</span>}
                  </label>
                );
              })}
            </div>
            <div className="modal-actions">
              <button type="button" onClick={close}>{t('close.cancel')}</button>
              <span className="spacer" />
              <button type="button" className="primary" disabled={chosen.length === 0} onClick={() => { void extractAll(chosen); }}>
                {t('extractAll.run', { count: chosen.length })}
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
