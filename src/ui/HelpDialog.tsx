import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useApp, useAppStore } from '../state/store';
import { startTour } from './example';

const GUIDE = {
  tr: 'https://github.com/oguzhankirecc/ouzoPlotDigitizer/blob/main/docs/kullanim-kilavuzu.md',
  en: 'https://github.com/oguzhankirecc/ouzoPlotDigitizer/blob/main/docs/user-guide.md',
};
/** AGPL-3.0 §13: users of the hosted app are offered its source. */
const SOURCE = 'https://github.com/oguzhankirecc/ouzoPlotDigitizer';
const KEYS = ['tools', 'snap', 'undo', 'delete', 'arrows', 'n', 'enter', 'pan', 'wheel', 'help'] as const;

/** Short how-to, keyboard shortcuts, guide link and version. */
export function HelpDialog() {
  const { t, i18n } = useTranslation();
  const open = useApp(s => s.helpOpen);
  const setHelpOpen = useApp(s => s.setHelpOpen);
  const store = useAppStore();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setHelpOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setHelpOpen]);

  if (!open) return null;
  const close = () => setHelpOpen(false);
  return createPortal(
    <div className="modal-backdrop" onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div ref={ref} className="modal help" role="dialog" aria-modal="true" aria-label={t('help.title')} data-modal tabIndex={-1}>
        <h2>{t('help.title')}</h2>
        <h3>{t('help.steps')}</h3>
        <ol>
          {[1, 2, 3, 4].map(k => <li key={k}>{t(`help.step${k}`)}</li>)}
        </ol>
        <p className="muted">{t('help.offline')}</p>
        <h3>{t('help.shortcuts')}</h3>
        <table className="keys">
          <thead><tr><th scope="col">{t('help.keys')}</th><th scope="col">{t('help.action')}</th></tr></thead>
          <tbody>
            {KEYS.map(k => <tr key={k}><td><kbd>{t(`help.k.${k}`)}</kbd></td><td>{t(`help.k.${k}Text`)}</td></tr>)}
          </tbody>
        </table>
        <div className="modal-actions">
          <a href={GUIDE[i18n.language === 'tr' ? 'tr' : 'en']} target="_blank" rel="noreferrer">{t('help.guide')}</a>
          <a href={SOURCE} target="_blank" rel="noreferrer">{t('help.source')}</a>
          <span className="muted">{t('help.version', { version: __APP_VERSION__ })}</span>
          <span className="spacer" />
          <button type="button" onClick={() => void startTour(store)}>{t('tour.start')}</button>
          <button type="button" className="primary" onClick={close}>{t('help.close')}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
