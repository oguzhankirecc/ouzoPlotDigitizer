// M10 akış testi: ok tuşunda büyüteç, Seç aracında kalibrasyon düzenleme, çizim araçlarında var olan
// noktayı düzenleme, nokta nokta geri alma ve eğitim turu.
// Çalıştır: node e2e/edit-flow.mjs   (makinede kurulu `playwright` gerekir)
import { createRequire } from 'node:module';
import { canvasTools, ok, openPage, run, uploadChart } from './harness.mjs';

const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

await run(async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const { page, errors } = await openPage(context);
  /** The project as autosaved (after the autosave delay). */
  const saved = async () => {
    await page.waitForTimeout(900);
    return page.evaluate(() => new Promise((resolve, reject) => {
      const req = indexedDB.open('ouzoplot', 1);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const get = req.result.transaction('kv').objectStore('kv').get('last');
        get.onsuccess = () => resolve(JSON.parse(get.result));
        get.onerror = () => reject(get.error);
      };
    }));
  };
  const pressed = name => page.getByRole('button', { name }).getAttribute('aria-pressed');
  const loupe = page.getByTestId('loupe');
  const away = () => page.mouse.move(640, 20);   // üst çubuk: tuvalin dışı

  await uploadChart(page, { line: true });
  const t = await canvasTools(page);
  await t.calibrate();

  // ── Seç aracında kalibrasyon işareti ──
  await t.tool('Seç (V)');
  await t.click(900, 700);
  ok('kalibrasyon işaretine tıklama Kalibrasyon aracına geçirdi', (await pressed('Kalibrasyon (C)')) === 'true');
  await away();
  ok('imleç tuvalden çıkınca büyüteç kapalı', (await loupe.count()) === 0);
  for (let k = 0; k < 5; k++) await page.keyboard.press('ArrowRight');
  ok('ok tuşuyla kaydırırken büyüteç noktayı gösteriyor', (await loupe.count()) === 1);
  await t.shot('20-buyutec-ok-tusu');
  const cal1 = (await saved()).calibration;
  ok('X2 ok tuşlarıyla sağa kaydı', cal1.x.p2.x > 900.5 && Math.abs(cal1.x.p2.y - 700) < 0.01, JSON.stringify(cal1.x.p2));
  await t.tool('Seç (V)');
  await t.drag([100, 100], [100, 140]);
  const cal2 = (await saved()).calibration;
  ok('Seç aracında Y2 işareti sürüklenerek taşındı', Math.abs(cal2.y.p2.y - 140) < 1.5, JSON.stringify(cal2.y.p2));
  await page.keyboard.press('Control+z');
  ok('sürükleme tek adımda geri alındı', Math.abs((await saved()).calibration.y.p2.y - 100) < 0.01);

  // ── Nokta aracında var olan nokta ──
  await t.tool('Nokta (P)');
  await t.click(300, 300);
  await t.click(500, 400);
  await t.click(300, 300);
  const pts = () => saved().then(p => p.series[0].parts[0].points);
  ok('var olan noktaya tıklama yeni nokta koymadı', (await pts()).length === 2);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const after = await pts();
  ok('ok tuşu yalnız tıklanan noktayı kaydırdı', after[0].y > 300.5 && Math.abs(after[1].y - 400) < 0.5, JSON.stringify(after));
  await t.drag([500, 400], [600, 450]);
  const moved = await pts();
  ok('nokta aracıyla nokta sürüklenerek taşındı', Math.abs(moved[1].x - 600) < 1.5 && moved.length === 2, JSON.stringify(moved));
  await t.click(700, 200);
  ok('sonraki tık aynı parçaya eklendi', (await pts()).length === 3);

  // ── Nokta nokta geri alma: eğri ──
  await t.tool('Eğri (S)');
  for (const [x, y] of [[150, 600], [300, 500], [450, 550], [600, 450]]) await t.click(x, y);
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Enter');
  const curve = async () => (await saved()).series[0].parts.find(p => p.type === 'spline');
  ok('yarım eğride Ctrl+Z son tıkı geri aldı', (await curve())?.controls.length === 3);
  await page.keyboard.press('Control+z');
  ok('bitmiş eğride Ctrl+Z son kontrolü geri aldı', (await curve())?.controls.length === 2);
  await page.keyboard.press('Control+z');
  ok('bir Ctrl+Z daha eğriyi sildi', (await curve()) === undefined);
  await page.keyboard.press('Control+y');
  await page.keyboard.press('Control+y');
  ok('Ctrl+Y kontrolleri geri getirdi', (await curve())?.controls.length === 3);

  // ── Eğitim turu ──
  await page.getByRole('button', { name: 'Yardım' }).click();
  await page.getByRole('button', { name: 'Eğitim turunu başlat' }).click();
  const tour = page.getByTestId('tour');
  ok('tur açıldı', (await tour.count()) === 1);
  const total = Number((await page.getByTestId('tour-progress').textContent()).split('/')[1]);
  let inView = true;
  for (let k = 1; k < total; k++) {
    await page.getByRole('button', { name: 'İleri' }).click();
    const b = await tour.boundingBox();
    if (!b || b.x < 0 || b.y < 0 || b.x + b.width > 1280 || b.y + b.height > 800) inView = false;
    if (k === 2) await t.shot('21-tur-kalibrasyon');
    if (k === 11) {
      await t.shot('22-tur-seriler');
      await page.addScriptTag({ path: axePath });
      const v = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations
        .filter(x => x.impact === 'serious' || x.impact === 'critical').map(x => x.id));
      ok('axe (tur): ciddi ihlal yok', v.length === 0, v.join(', '));
    }
  }
  ok(`turun ${total} adımı da ekranın içinde`, inView);
  await page.getByRole('button', { name: 'Bitir' }).click();
  ok('Bitir turu kapattı, vurgu kalmadı', (await tour.count()) === 0 && (await page.locator('.tour-target').count()) === 0);

  ok('konsolda hata yok', errors.length === 0, errors.join('\n'));
});
