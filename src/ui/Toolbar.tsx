import { useTranslation } from 'react-i18next';
import { useApp } from '../state/store';

export function Toolbar(props: { onOpen: () => void }) {
  const { t } = useTranslation();
  const hasImage = useApp(s => s.decoded !== null);
  const fit = useApp(s => s.fit);
  const zoomTo100 = useApp(s => s.zoomTo100);
  const zoomStep = useApp(s => s.zoomStep);
  return (
    <div className="toolbar" role="toolbar">
      <button type="button" onClick={props.onOpen}>{t('toolbar.open')}</button>
      <span className="toolbar-sep" />
      <button type="button" disabled={!hasImage} onClick={fit}>{t('toolbar.fit')}</button>
      <button type="button" disabled={!hasImage} onClick={zoomTo100}>{t('toolbar.actual')}</button>
      <button type="button" disabled={!hasImage} onClick={() => zoomStep(1)} aria-label={t('toolbar.zoomIn')} title={t('toolbar.zoomIn')}>+</button>
      <button type="button" disabled={!hasImage} onClick={() => zoomStep(-1)} aria-label={t('toolbar.zoomOut')} title={t('toolbar.zoomOut')}>−</button>
    </div>
  );
}
