import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { I18nextProvider } from 'react-i18next';
import { initI18n, type Lang } from '../i18n';
import { createAppStore, StoreProvider, type StoreDeps } from '../state/store';

/** Renders `ui` with i18n and a store whose decoder reports an image of `size` (default 4000×3000). */
export function renderApp(ui: ReactElement, lang: Lang = 'tr', size = { width: 4000, height: 3000 }, deps: Partial<StoreDeps> = {}) {
  const i18n = initI18n(lang);
  const store = createAppStore({
    decode: async () => ({ ...size, source: {} as CanvasImageSource }),
    seriesName: n => i18n.t('panel.seriesName', { n }),
    ...deps,
  });
  const result = render(<I18nextProvider i18n={i18n}><StoreProvider store={store}>{ui}</StoreProvider></I18nextProvider>);
  return { ...result, store, i18n };
}
