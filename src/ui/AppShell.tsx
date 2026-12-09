import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { CanvasView } from '../canvas/CanvasView';
import { Loupe } from '../canvas/Loupe';
import { useApp } from '../state/store';
import './AppShell.css';
import { CalibrationCard } from './CalibrationCard';
import { FileMenu } from './FileMenu';
import { AutoCard } from './AutoCard';
import { ColorCard } from './ColorCard';
import { FreehandCard } from './FreehandCard';
import { LeftPanel } from './LeftPanel';
import { PartCard } from './PartCard';
import { StatusBar } from './StatusBar';
import { Toolbar } from './Toolbar';
import { VertexCard } from './VertexCard';
import { useImageIntake } from './useImageIntake';
import { useShortcuts } from './useShortcuts';

export function AppShell() {
  const { t, i18n } = useTranslation();
  const fileInput = useRef<HTMLInputElement>(null);
  const hasImage = useApp(s => s.decoded !== null);
  const error = useApp(s => s.error);
  const clearError = useApp(s => s.clearError);
  const { accept } = useImageIntake();
  useShortcuts();
  const openPicker = () => fileInput.current?.click();
  const nextLang = i18n.language === 'tr' ? 'en' : 'tr';

  return (
    <div className="shell">
      <header className="topbar">
        <h1>ouzoPlotDigitizer</h1>
        <span className="tagline">{t('app.tagline')}</span>
        <span className="spacer" />
        <FileMenu />
        <button type="button" onClick={() => void i18n.changeLanguage(nextLang)}>{t('lang.switch')}</button>
        <input
          ref={fileInput}
          data-testid="file-input"
          type="file"
          accept="image/*"
          hidden
          onChange={e => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void accept(f);
          }}
        />
      </header>
      <div className="body">
        <LeftPanel />
        <main
          className="canvas-area"
          data-testid="canvas-area"
        >
          <CanvasView />
          <Toolbar onOpen={openPicker} />
          <CalibrationCard />
          <div className="side-cards">
            <FreehandCard />
            <ColorCard />
            <AutoCard />
            <PartCard />
            <VertexCard />
          </div>
          {!hasImage && (
            <div className="empty">
              <p>{t('empty.hint')}</p>
              <button type="button" className="primary" onClick={openPicker}>{t('toolbar.open')}</button>
            </div>
          )}
          {error && (
            <div className="alert" role="alert">
              <span>{t(error)}</span>
              <button type="button" onClick={clearError}>{t('error.dismiss')}</button>
            </div>
          )}
          <Loupe />
        </main>
      </div>
      <StatusBar />
    </div>
  );
}
