import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { I18nextProvider } from 'react-i18next';
import { initI18n, type Lang } from '../i18n';
import { createAppStore, StoreProvider } from '../state/store';

/** Renders `ui` with i18n and a store whose decoder reports a 4000×3000 image. */
export function renderApp(ui: ReactElement, lang: Lang = 'tr') {
  const store = createAppStore({ decode: async () => ({ width: 4000, height: 3000, source: {} as CanvasImageSource }) });
  const i18n = initI18n(lang);
  const result = render(<I18nextProvider i18n={i18n}><StoreProvider store={store}>{ui}</StoreProvider></I18nextProvider>);
  return { ...result, store, i18n };
}
