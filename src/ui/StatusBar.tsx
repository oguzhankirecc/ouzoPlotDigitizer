import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { createTransform } from '../core/calibration';
import { useApp } from '../state/store';
import { formatValue } from './format';

export function StatusBar() {
  const { t } = useTranslation();
  const cursor = useApp(s => s.cursor);
  const scale = useApp(s => s.viewport.scale);
  const hasImage = useApp(s => s.decoded !== null);
  const calibration = useApp(s => s.history.present.calibration);
  const transform = useMemo(() => (calibration ? createTransform(calibration) : null), [calibration]);

  let readout = t('status.noCursor');
  if (cursor && transform) {
    const d = transform.toData(cursor);
    readout = t('status.cursorData', { x: formatValue(d.x), y: formatValue(d.y) });
  } else if (cursor) {
    readout = t('status.cursorPx', { x: cursor.x.toFixed(1), y: cursor.y.toFixed(1) });
  }
  return (
    <footer className="statusbar">
      <span data-testid="cursor-readout">{readout}</span>
      {hasImage && <span data-testid="zoom-readout">{t('status.zoom', { value: Math.round(scale * 100) })}</span>}
      {calibration ? <span>{t('status.calibrated')}</span> : <span className="warn">{t('status.notCalibrated')}</span>}
    </footer>
  );
}
