import { useTranslation } from 'react-i18next';
import { useApp } from '../state/store';

export function StatusBar() {
  const { t } = useTranslation();
  const cursor = useApp(s => s.cursor);
  const scale = useApp(s => s.viewport.scale);
  const hasImage = useApp(s => s.decoded !== null);
  const calibrated = useApp(s => s.history.present.calibration !== null);
  return (
    <footer className="statusbar">
      <span data-testid="cursor-readout">
        {cursor ? `x ${cursor.x.toFixed(1)} · y ${cursor.y.toFixed(1)} px` : t('status.noCursor')}
      </span>
      {hasImage && <span data-testid="zoom-readout">{t('status.zoom', { value: Math.round(scale * 100) })}</span>}
      {!calibrated && <span>{t('status.notCalibrated')}</span>}
    </footer>
  );
}
