import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { CanvasView } from '../canvas/CanvasView';
import { Loupe } from '../canvas/Loupe';
import { useApp, useAppStore } from '../state/store';
import './AppShell.css';
import { CalibrationCard } from './CalibrationCard';
import { FileMenu } from './FileMenu';
import { HelpDialog } from './HelpDialog';
import { parseProject } from '../core/projectFile';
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
  const setHelpOpen = useApp(s => s.setHelpOpen);
  const store = useAppStore();
  const openExample = async () => {
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}examples/ornek.ouzoplot.json`);
      if (!res.ok) throw new Error(String(res.status));
      await store.getState().loadProject(parseProject(await res.text()));
    } catch {
      store.getState().setError('error.exampleFailed');
    }
  };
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
        <button type="button" onClick={() => setHelpOpen(true)}>{t('help.open')}</button>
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
              <button type="button" onClick={() => void openExample()}>{t('example.open')}</button>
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
      <HelpDialog />
    </div>
  );
}
