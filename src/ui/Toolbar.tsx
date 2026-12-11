import { useTranslation } from 'react-i18next';
import { useApp } from '../state/store';

/** "Seç (V)" → name plus the shortcut in a span that touch screens hide. */
function label(text: string) {
  const m = /^(.*?)\s*\((\w)\)$/.exec(text);
  return m ? <>{m[1]}{' '}<span className="key">({m[2]})</span></> : text;
}

export function Toolbar(props: { onOpen: () => void }) {
  const { t } = useTranslation();
  const hasImage = useApp(s => s.decoded !== null);
  const fit = useApp(s => s.fit);
  const zoomTo100 = useApp(s => s.zoomTo100);
  const zoomStep = useApp(s => s.zoomStep);
  const tool = useApp(s => s.tool);
  const setTool = useApp(s => s.setTool);
  const snapEnabled = useApp(s => s.snapEnabled);
  const toggleSnap = useApp(s => s.toggleSnap);
  const nudgePad = useApp(s => s.nudgePad);
  const setNudgePad = useApp(s => s.setNudgePad);
  const readXOpen = useApp(s => s.readXOpen);
  const setReadXOpen = useApp(s => s.setReadXOpen);
  return (
    <div className="toolbar" role="toolbar">
      <button type="button" disabled={!hasImage} data-tour="select" aria-pressed={tool === 'select'} onClick={() => setTool('select')}>{label(t('toolbar.select'))}</button>
      <button type="button" disabled={!hasImage} data-tour="calibrate" aria-pressed={tool === 'calibrate'} onClick={() => setTool('calibrate')}>{label(t('toolbar.calibrate'))}</button>
      <span className="toolbar-sep" />
      {(['point', 'line', 'spline', 'freehand'] as const).map(x => (
        <button key={x} type="button" data-tour={x} disabled={!hasImage} aria-pressed={tool === x} onClick={() => setTool(x)}>{label(t(`toolbar.${x}`))}</button>
      ))}
      <span className="toolbar-sep" />
      <button type="button" disabled={!hasImage} data-tour="eyedropper" aria-pressed={tool === 'eyedropper'} onClick={() => setTool('eyedropper')}>{label(t('toolbar.eyedropper'))}</button>
      <button type="button" disabled={!hasImage} data-tour="auto" aria-pressed={tool === 'auto'} onClick={() => setTool('auto')}>{label(t('toolbar.auto'))}</button>
      <button type="button" disabled={!hasImage} data-tour="snap" aria-pressed={snapEnabled} onClick={toggleSnap}>{label(t('toolbar.snap'))}</button>
      <button type="button" disabled={!hasImage} data-tour="readx" aria-pressed={readXOpen} onClick={() => setReadXOpen(!readXOpen)}>{t('toolbar.readX')}</button>
      <button type="button" disabled={!hasImage} aria-pressed={nudgePad} onClick={() => setNudgePad(!nudgePad)}>{t('toolbar.nudgePad')}</button>
      <span className="toolbar-sep" />
      <button type="button" data-tour="open" onClick={props.onOpen}>{t('toolbar.open')}</button>
      <span className="toolbar-sep" />
      <button type="button" data-tour="view" disabled={!hasImage} onClick={fit}>{t('toolbar.fit')}</button>
      <button type="button" disabled={!hasImage} onClick={zoomTo100}>{t('toolbar.actual')}</button>
      <button type="button" disabled={!hasImage} onClick={() => zoomStep(1)} aria-label={t('toolbar.zoomIn')} title={t('toolbar.zoomIn')}>+</button>
      <button type="button" disabled={!hasImage} onClick={() => zoomStep(-1)} aria-label={t('toolbar.zoomOut')} title={t('toolbar.zoomOut')}>−</button>
    </div>
  );
}
