import i18next, { type i18n } from 'i18next';
import { initReactI18next } from 'react-i18next';
import tr from './tr.json';
import en from './en.json';

export type Lang = 'tr' | 'en';

const STORAGE_KEY = 'ouzo.lang';

// Storage may be blocked (privacy mode, sandboxed frames): never let it stop the app.
function readStored(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStored(lng: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, lng);
  } catch {
    // ignore: the choice just won't be remembered
  }
}

function detectLang(): Lang {
  const stored = readStored();
  if (stored === 'tr' || stored === 'en') return stored;
  return navigator.language.toLowerCase().startsWith('tr') ? 'tr' : 'en';
}

/** Creates an isolated i18next instance with TR and EN resources. */
export function initI18n(lang?: Lang): i18n {
  const instance = i18next.createInstance();
  void instance.use(initReactI18next).init({
    resources: { tr: { translation: tr }, en: { translation: en } },
    lng: lang ?? detectLang(),
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
    initAsync: false,
  });
  // Keep <html lang> in step: CSS text-transform (e.g. Turkish dotted İ) depends on it.
  document.documentElement.lang = instance.language;
  instance.on('languageChanged', (lng: string) => {
    writeStored(lng);
    document.documentElement.lang = lng;
  });
  return instance;
}
