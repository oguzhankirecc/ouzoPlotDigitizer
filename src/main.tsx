import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { decodeImage, readPixels } from './canvas/imageInput';
import { initI18n } from './i18n';
import { restoreAutosave, startAutosave } from './state/autosave';
import { createIdbStorage } from './storage/projectStorage';
import { createAppStore, StoreProvider } from './state/store';
import { createWorkerColorEngine } from './worker/colorEngine';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { PwaUpdate } from './pwa';
import App from './App.tsx';

const i18n = initI18n();
const store = createAppStore({
  decode: decodeImage,
  readPixels,
  colorEngine: createWorkerColorEngine(),
  seriesName: n => i18n.t('panel.seriesName', { n }),
});

const storage = createIdbStorage();
// Saving starts only after the last project has been looked up, so an empty start never overwrites it.
void restoreAutosave(store, storage).finally(() => startAutosave(store, storage));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nextProvider i18n={i18n}>
      <StoreProvider store={store}>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
        <PwaUpdate />
      </StoreProvider>
    </I18nextProvider>
  </StrictMode>,
);
