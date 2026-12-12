// M11 akış testi: parça sil/gizle/vurgu, snap'le eğrinin çizgiye oturması, Alt+tıkla kontrol
// ekleme, damlalıkta baskın renkler, otomatik çıkarmada çoklu alan (dikdörtgen + fırça) ve
// Görseli kapat. Sonuçlar otomatik kayıttan (IndexedDB) okunur.
// Çalıştır: node e2e/m11-flow.mjs   (makinede kurulu `playwright` gerekir)
import { canvasTools, ok, openPage, run, uploadChart } from './harness.mjs';

const sineY = x => 450 + Math.sin((x - 150) / 60) * 120;
const pinkY = x => 600 + (x - 200) * (250 - 600) / 600;

await run(async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const { page, errors } = await openPage(context);
  await uploadChart(page, { line: true });
  const t = await canvasTools(page);
  await t.calibrate();
  const saved = async () => {
    await page.waitForTimeout(900);
    return page.evaluate(() => new Promise((resolve, reject) => {
      const req = indexedDB.open('ouzoplot', 1);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const get = req.result.transaction('kv').objectStore('kv').get('last');
        get.onsuccess = () => resolve(get.result ? JSON.parse(get.result) : null);
      };
    }));
  };
  const dense = c => page.evaluate(async q => (await import('/src/core/spline.ts')).splineToPolyline(q), c);

  // ── Parçalar: vurgu, gizle, sil ──
  await t.tool('Doğru (L)');
  await t.click(150, 150); await t.click(450, 200);
  await t.click(500, 150); await t.click(850, 200);
  const list = page.locator('.part-list');
  await list.getByRole('button', { name: 'Doğru · N=10' }).first().click();
  ok('listede seçili parça işaretli', (await list.locator('li.selected').count()) === 1);
  await t.shot('23-secili-parca-halesi');
  await page.getByRole('button', { name: 'Doğru · N=10 parçasını gizle' }).first().click();
  let s = (await saved()).series[0];
  ok('ilk parça gizlendi', s.parts[0].hidden === true && !s.parts[1].hidden);
  await page.getByRole('button', { name: 'Doğru · N=10 parçasını sil' }).nth(1).click();
  s = (await saved()).series[0];
  ok('ikinci parça silindi, gizli olan kaldı', s.parts.length === 1 && s.parts[0].hidden === true);
  await page.getByRole('button', { name: 'Doğru · N=10 parçasını sil' }).click();

  // ── Snap: eğri çizgiyi izler ──
  await page.keyboard.press('g');
  await t.tool('Eğri (S)');
  const xs = [180, 280, 380, 480, 580, 680, 800];
  for (const x of xs) await t.click(x, sineY(x) + 3);
  await page.keyboard.press('Enter');
  s = (await saved()).series[0];
  const curve = s.parts.find(p => p.type === 'spline');
  const pts = (await dense(curve.controls)).filter(p => p.x > 190 && p.x < 790);
  const worst = Math.max(...pts.map(p => Math.abs(p.y - sineY(p.x))));
  ok('snap açıkken eğri çizgiye oturdu (en büyük sapma ≤ 2 px)', worst <= 2, worst.toFixed(2) + ' ' + JSON.stringify(curve.controls.map(c => [Math.round(c.x), Math.round(c.y - sineY(c.x))])));
  ok('ara kontrol noktaları eklendi', curve.controls.length > xs.length, String(curve.controls.length));
  await t.shot('24-snap-egri');

  // ── Alt+tık: araya kontrol ──
  const before = curve.controls.length;
  const mx = (curve.controls[1].x + curve.controls[2].x) / 2;
  await page.keyboard.down('Alt');
  await t.click(mx, sineY(mx));
  await page.keyboard.up('Alt');
  s = (await saved()).series[0];
  ok('Alt+tık eğriye kontrol ekledi', s.parts.find(p => p.type === 'spline').controls.length === before + 1);
  await page.keyboard.press('g');

  // ── Damlalık: baskın renkler ──
  await t.tool('Damlalık (I)');
  const swatches = page.locator('.palette-swatch');
  const n = await swatches.count();
  const titles = await swatches.evaluateAll(b => b.map(x => x.title));
  ok('görseldeki baskın renkler listelendi (3–6)', n >= 3 && n <= 6, titles.join(' '));
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const near = (c, rgb) => Math.hypot(...hex(c).map((v, i) => v - rgb[i])) < 30;
  ok('pembe, yeşil ve siyah çizgi renkleri var', [[214, 51, 108], [43, 138, 62], [0, 0, 0]].every(rgb => titles.some(c => near(c, rgb))), titles.join(' '));
  await t.shot('25-baskin-renkler');

  // ── Otomatik: çoklu alan (yeni seride pembe doğru) ──
  await page.getByRole('button', { name: '+ Yeni seri' }).click();
  const pink = titles.find(c => near(c, [214, 51, 108]));
  await page.getByRole('button', { name: `${pink} rengini kullan` }).click();
  await t.tool('Otomatik (A)');
  const card = page.getByTestId('auto-card');
  await t.drag([200, 520], [330, 640]);                      // dikdörtgen: doğrunun sol ucu
  await t.drag([420, 420], [520, 560]);                      // ikinci dikdörtgen: ortası
  await card.getByRole('button', { name: 'Fırça' }).click();
  await t.drag([660, pinkY(660)], [790, pinkY(790)], 20);      // fırça: sağ ucu boyunca
  ok('kart 3 alan gösteriyor', (await page.getByTestId('area-summary').textContent()).includes('3 alan'));
  await t.shot('26-coklu-alan');
  await card.getByRole('button', { name: 'Çıkar', exact: true }).click();
  await card.getByRole('button', { name: 'Seriye ekle' }).click();
  await card.getByText(/parça seriye eklendi/).waitFor();
  const all = (await saved()).series[1];
  const samples = (await Promise.all(all.parts.map(p => dense(p.controls)))).flat();
  const inAreas = p => (p.x >= 198 && p.x <= 332) || (p.x >= 418 && p.x <= 522) || (p.x >= 640 && p.x <= 800);
  ok('çıkarma yalnız alanlarda: her parça bir alanın içinde', samples.length > 0 && samples.every(inAreas),
    JSON.stringify(samples.filter(p => !inAreas(p)).slice(0, 3)));
  ok('üç alanın her biri parça verdi', [265, 470, 720].every(x => samples.some(p => Math.abs(p.x - x) < 40)));
  const mean = samples.reduce((a, p) => a + Math.abs(p.y - pinkY(p.x)), 0) / samples.length;
  ok('çıkan parçalar doğrunun üstünde (ort. ≤ 1 px)', mean <= 1, mean.toFixed(2));

  // ── Görseli kapat ──
  await page.getByRole('button', { name: 'Görseli kapat' }).click();
  const dlg = page.getByRole('alertdialog');
  ok('kaydedilmemiş iş için soruldu', (await dlg.count()) === 1);
  await t.shot('27-kapat-sorusu');
  await page.getByRole('button', { name: 'Kaydetmeden kapat' }).click();
  ok('boş ekrana dönüldü', (await page.getByRole('button', { name: 'Örnek projeyi aç' }).count()) === 1);
  await page.waitForTimeout(300);
  await page.reload();
  await page.waitForTimeout(800);
  ok('yeniden yüklemede eski iş geri gelmedi', (await page.getByRole('button', { name: 'Örnek projeyi aç' }).count()) === 1);

  ok('konsolda hata yok', errors.length === 0, errors.join('\n'));
});
