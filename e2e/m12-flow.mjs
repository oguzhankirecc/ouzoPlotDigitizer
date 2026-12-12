// M12 akış testi: X'te oku (kart + dışa aktarmada belirli x), Tüm renkleri çıkar, dokunmatik
// (iki parmak yakınlaştırma, parmak kalkınca nokta, ☰ paneli). Sonuçlar otomatik kayıttan okunur.
// Çalıştır: node e2e/m12-flow.mjs   (makinede kurulu `playwright` gerekir)
import { canvasTools, ok, openPage, run, uploadChart } from './harness.mjs';

const saved = page => page.waitForTimeout(900).then(() => page.evaluate(() => new Promise((resolve, reject) => {
  const req = indexedDB.open('ouzoplot', 1);
  req.onerror = () => reject(req.error);
  req.onsuccess = () => {
    const get = req.result.transaction('kv').objectStore('kv').get('last');
    get.onsuccess = () => resolve(get.result ? JSON.parse(get.result) : null);
  };
})));

await run(async ({ browser }) => {
  // ── B: X'te oku ──
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const { page, errors } = await openPage(context);
    await uploadChart(page, { line: true });
    const t = await canvasTools(page);
    await t.calibrate();
    await t.tool('Doğru (L)');
    await t.click(200, 600); await t.click(800, 250);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: "X'te oku" }).click();
    await page.getByLabel('x değeri', { exact: true }).fill('5');
    const y = Number(((await page.getByTestId('readx-y').first().textContent()) ?? '').replace(',', '.'));
    ok("x=5'te y ≈ 27.5", Math.abs(y - 27.5) < 0.1, String(y));
    await t.shot('25-x-te-oku');
    await page.getByLabel('x değeri', { exact: true }).fill('50');
    ok('eğri dışında "eğri yok"', (await page.getByTestId('readx-y').first().textContent()).includes('eğri yok'));
    await page.getByTestId('readx-card').getByRole('button', { name: 'Kapat' }).click();

    await page.getByRole('button', { name: 'Dışa aktar' }).click();
    await page.getByLabel('Örnekleme', { exact: true }).selectOption('x');
    await page.getByRole('textbox', { name: 'x değerleri' }).fill('2:2:8 20');
    const rows = (await page.getByTestId('export-preview').textContent()).split('\n');
    ok('önizleme başlık + 5 satır', rows.length === 6, JSON.stringify(rows));
    const y2 = Number(rows[1].split('\t')[1]);
    ok("x=2'de y ≈ 13.5", Math.abs(y2 - 13.5) < 0.1, rows[1]);
    ok('eğri dışındaki x boş hücre', rows[5].split('\t')[1] === '', JSON.stringify(rows[5]));
    ok('boş hücre uyarısı', await page.getByText(/1 hücrede eğri yok/).isVisible());
    await t.shot('26-disa-aktar-x');
    ok('konsol hatası yok (B)', errors.length === 0, errors.join('|'));
    await context.close();
  }

  // ── C: Tüm renkleri çıkar ──
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const { page, errors } = await openPage(context);
    await uploadChart(page, { line: true });
    await page.keyboard.press('a');
    await page.getByRole('button', { name: 'Tüm renkleri çıkar…' }).click();
    const dlg = page.getByRole('dialog');
    const boxes = dlg.getByRole('checkbox');
    const n = await boxes.count();
    ok('palette ≥ 3 renk', n >= 3, String(n));
    ok('siyah (eksen) varsayılan kapalı', !(await dlg.getByRole('checkbox', { name: '#000000' }).isChecked()));
    await t_shot(page, '27-tum-renkler-onay');
    await dlg.getByRole('button', { name: /rengi çıkar/ }).click();
    await dlg.getByTestId('xall-result').waitFor();
    await t_shot(page, '28-tum-renkler-sonuc');
    await dlg.getByRole('button', { name: 'Kapat' }).click();
    let p = await saved(page);
    ok('pembe ve yeşil için ayrı seri', p.series.length === 2 && p.series.every(s => s.parts.length >= 1), JSON.stringify(p.series.map(s => s.detect?.color)));
    await page.getByTestId('main-canvas').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Control+z');
    p = await saved(page);
    ok('tek geri alma ikisini de kaldırır', p.series.length === 0);
    ok('konsol hatası yok (C)', errors.length === 0, errors.join('|'));
    await context.close();
  }

  // ── A: dokunmatik ──
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const { page, errors } = await openPage(context);
    await uploadChart(page, { line: true });
    const cdp = await context.newCDPSession(page);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, id) => ({ x: p.x, y: p.y, id })) });
    const box = await page.getByTestId('main-canvas').boundingBox();
    const c = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const zoom = () => page.getByTestId('zoom-readout').textContent();

    ok('☰ düğmesi görünür, panel kapalı', await page.getByRole('button', { name: 'Seri paneli' }).isVisible());
    await page.getByRole('button', { name: 'Seri paneli' }).click();
    ok('☰ paneli açar', (await page.locator('.leftpanel.open').count()) === 1);
    await page.getByRole('button', { name: 'Seri paneli' }).click();
    await t_shot(page, '29-telefon');

    // İki parmak açılınca yakınlaşır ve nokta eklenmez.
    await page.getByRole('button', { name: /Nokta/ }).first().click();
    const z0 = await zoom();
    await touch('touchStart', [{ x: c.x - 30, y: c.y }, { x: c.x + 30, y: c.y }]);
    for (let i = 1; i <= 6; i++) await touch('touchMove', [{ x: c.x - 30 - i * 12, y: c.y }, { x: c.x + 30 + i * 12, y: c.y }]);
    await touch('touchEnd', []);
    await page.waitForTimeout(200);
    ok('iki parmakla yakınlaşma', (await zoom()) !== z0, `${z0} → ${await zoom()}`);
    let p = await saved(page);
    ok('çimdik nokta eklemedi', p === null || p.series.every(s => s.parts.length === 0), JSON.stringify(p?.series));

    // Tek parmak dokunuşu: nokta parmak kalkınca eklenir.
    await touch('touchStart', [{ x: c.x, y: c.y + 40 }]);
    await page.waitForTimeout(100);
    p = await saved(page);
    ok('parmak inikken nokta yok', p === null || p.series.every(s => s.parts.length === 0));
    await touch('touchEnd', []);
    p = await saved(page);
    ok('parmak kalkınca nokta eklendi', p?.series[0]?.parts[0]?.points?.length === 1, JSON.stringify(p?.series?.[0]?.parts));
    ok('ok tuşları ekranda ve seçili noktayla etkin', await page.getByRole('button', { name: 'Sağa' }).isEnabled());
    const before = (await saved(page)).series[0].parts[0].points[0].x;
    await page.getByRole('button', { name: 'Sağa' }).click();
    ok('ok tuşu noktayı kaydırdı', (await saved(page)).series[0].parts[0].points[0].x > before);
    await page.locator('.sheet-handle:visible').first().tap();
    ok('kartlar küçüldü', (await page.locator('.canvas-area.sheets-collapsed').count()) === 1);
    ok('araç adlarında kısayol harfi gizli', !(await page.getByRole('button', { name: /^Nokta/ }).first().innerText()).includes('(P)'));
    await t_shot(page, '30-telefon-ok-tuslari');
    ok('konsol hatası yok (A)', errors.length === 0, errors.join('|'));
    await context.close();
  }
});

async function t_shot(page, name) {
  const { out } = await import('./harness.mjs');
  await page.screenshot({ path: `${out}/${name}.png` });
}
