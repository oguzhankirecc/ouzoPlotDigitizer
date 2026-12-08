import { initI18n } from './index';

test('sayfa dili arayüz diliyle başlar ve değişince güncellenir', async () => {
  const i18n = initI18n('en');
  expect(document.documentElement.lang).toBe('en');
  await i18n.changeLanguage('tr');
  expect(document.documentElement.lang).toBe('tr');
});
