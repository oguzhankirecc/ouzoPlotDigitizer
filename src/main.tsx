import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { decodeImage } from './canvas/imageInput';
import { initI18n } from './i18n';
import { createAppStore, StoreProvider } from './state/store';
import App from './App.tsx';

const store = createAppStore({ decode: decodeImage });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nextProvider i18n={initI18n()}>
      <StoreProvider store={store}>
        <App />
      </StoreProvider>
    </I18nextProvider>
  </StrictMode>,
);
