import { useTranslation } from 'react-i18next';

export default function App() {
  const { t, i18n } = useTranslation();
  const next = i18n.language === 'tr' ? 'en' : 'tr';
  return (
    <main>
      <h1>ouzoPlotDigitizer</h1>
      <p>{t('app.tagline')}</p>
      <button type="button" onClick={() => void i18n.changeLanguage(next)}>
        {t('lang.switch')}
      </button>
    </main>
  );
}
