import { initI18n } from './index';

test('tarayıcı depolaması engelliyse uygulama yine açılır', async () => {
  const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('blocked', 'SecurityError'); });
  const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('blocked', 'SecurityError'); });
  try {
    const i18n = initI18n();
    await i18n.changeLanguage('en');
    expect(i18n.language).toBe('en');
  } finally {
    get.mockRestore(); set.mockRestore();
  }
});
