import { useTranslation } from 'react-i18next';

export function LeftPanel() {
  const { t } = useTranslation();
  return (
    <aside className="leftpanel">
      <h2 className="panel-label">{t('panel.series')}</h2>
      <p className="muted">{t('panel.noSeries')}</p>
    </aside>
  );
}
