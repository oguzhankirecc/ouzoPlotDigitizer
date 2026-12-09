import { useTranslation } from 'react-i18next';

/** "A new version is ready": reloading is safe, the work is in the autosave. */
export function UpdateBanner(props: { show: boolean; onUpdate: () => void; onDismiss: () => void }) {
  const { t } = useTranslation();
  if (!props.show) return null;
  return (
    <div className="update-banner" role="status">
      <span>{t('update.ready')}</span>
      <button type="button" className="primary" onClick={props.onUpdate}>{t('update.reload')}</button>
      <button type="button" onClick={props.onDismiss}>{t('update.later')}</button>
    </div>
  );
}
