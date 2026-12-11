import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

/** Asks whether to save unsaved work before the image is closed. */
export function CloseDialog(props: { onSave: () => void; onDiscard: () => void; onCancel: () => void }) {
  const { t } = useTranslation();
  const saveRef = useRef<HTMLButtonElement>(null);
  const { onCancel } = props;
  useEffect(() => {
    saveRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);
  return createPortal(
    <div className="modal-backdrop" onClick={e => { if (e.target === e.currentTarget) onCancel(); }}>
      <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="close-title" aria-describedby="close-body" data-modal>
        <h2 id="close-title">{t('close.title')}</h2>
        <p id="close-body">{t('close.body')}</p>
        <div className="modal-actions">
          <button type="button" onClick={onCancel}>{t('close.cancel')}</button>
          <span className="spacer" />
          <button type="button" onClick={props.onDiscard}>{t('close.discard')}</button>
          <button ref={saveRef} type="button" className="primary" onClick={props.onSave}>{t('close.save')}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
