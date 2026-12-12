// M9 akış testi: GitHub Pages alt yolunda derlenmiş sürüm — çevrim dışı açılış (PWA), örnek proje,
// Worker'lı otomatik çıkarma, yardım penceresi ve axe-core erişilebilirlik taraması.
// Çalıştır: node e2e/release-flow.mjs   (makinede kurulu `playwright` gerekir; önce derler)
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { ok, openPage, PORT, root, run } from './harness.mjs';

const BASE = '/ouzoPlotDigitizer/';
process.env.BASE = BASE;   // vite preview serves dist under the same base
execFileSync(join(root, 'node_modules/.bin/vite'), ['build'], { cwd: root, stdio: 'ignore' });
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

await run(async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const { page, errors } = await openPage(context, `http://localhost:${PORT}${BASE}`);

  /** Serious and critical axe violations on the page as it is now. */
  const axe = async name => {
    await page.addScriptTag({ path: axePath });
    const v = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations
      .filter(x => x.impact === 'serious' || x.impact === 'critical')
      .map(x => `${x.id}: ${x.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`));
    ok(`axe (${name}): ciddi ihlal yok`, v.length === 0, v.join('\n'));
  };

  // ── Service worker devrede ──
  await page.evaluate(async () => {
    const r = await navigator.serviceWorker.ready;
    while (r.active?.state !== 'activated') await new Promise(res => setTimeout(res, 100));
  });
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  ok('service worker sayfayı yönetiyor', true);
  await axe('boş ekran');

  // ── Çevrim dışı ──
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'Örnek projeyi aç' }).click();
  await page.getByText('Ölçüm').waitFor();
  ok('çevrim dışı: uygulama ve örnek proje açıldı', (await page.getByText('Noktalar', { exact: true }).count()) > 0);
  ok('kalibre', (await page.getByText('Kalibre ✓').count()) === 1);

  // ── Çevrim dışı otomatik çıkarma (Worker) ──
  await page.getByText('Ölçüm').click();
  await page.keyboard.press('a');
  await page.getByTestId('auto-card').getByRole('button', { name: 'Çıkar', exact: true }).click();
  await page.getByTestId('auto-card').getByRole('button', { name: 'Seriye ekle' }).click();
  await page.getByTestId('auto-card').getByText('1 parça seriye eklendi').waitFor();
  ok('çevrim dışı otomatik çıkarma çalıştı', true);
  await page.screenshot({ path: join(root, 'e2e', 'out', '16-cevrimdisi-ornek.png') });
  await axe('görsel ve kartlar');

  // ── Yardım ──
  await page.keyboard.press('Escape');
  await page.keyboard.press('?');
  const dlg = page.getByRole('dialog', { name: 'Yardım' });
  await dlg.waitFor();
  ok('yardım: sürüm 1.3.3', (await dlg.textContent()).includes('Sürüm 1.3.3'));
  await page.screenshot({ path: join(root, 'e2e', 'out', '17-yardim.png') });
  await axe('yardım penceresi');
  await page.keyboard.press('Escape');
  ok('Esc yardımı kapattı', (await dlg.count()) === 0);

  ok('konsolda hata yok', errors.length === 0, errors.join('\n'));
}, { preview: true });
