// M4 ana akış testi: tarayıcıda, yalnız arayüz üzerinden.
// Çalıştır: node e2e/main-flow.mjs   (makinede kurulu `playwright` gerekir)
import { ok, openPage, run, uploadChart, canvasTools } from './harness.mjs';

await run(async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const { page, errors } = await openPage(context);
  await uploadChart(page);
  const { click, dblclick, drag, readout, curveY, tool, shot, calibrate } = await canvasTools(page);

  // ── Kalibrasyon ──
  await calibrate();
  ok('kalibre: (500,400) → x 5 · y 30', (await readout(500, 400)) === 'x 5 · y 30', await readout(500, 400));

  // ── Doğru ve eğri ──
  await tool('Doğru (L)');
  await click(150, 600); await click(450, 600);
  await page.getByLabel('Nokta sayısı (N)').fill('20');
  await page.getByLabel('Nokta sayısı (N)').press('Enter');
  ok('doğru N=20', (await page.getByLabel('Nokta sayısı (N)').inputValue()) === '20');
  await tool('Eğri (S)');
  for (const [x, y] of [[500, 500], [600, 300], [700, 400], [800, 250], [850, 300]]) await click(x, y);
  await page.keyboard.press('Enter');
  await page.getByLabel('Nokta sayısı (N)').fill('20');
  await page.getByLabel('Nokta sayısı (N)').press('Enter');
  ok('eğri N=20', (await page.getByLabel('Nokta sayısı (N)').inputValue()) === '20');
  await shot('1-cizim');

  // ── Eklem: eğrinin başını doğrunun sonuna sürükle ──
  await tool('Seç (V)');
  await drag([500, 500], [452, 598]);
  await page.getByTestId('main-canvas').click({ position: { x: 5, y: 5 } });
  await click(700, 400);                                    // eğri gövdesi/kontrolü
  const spline = await curveY(650, 350);
  ok('eğri çizili', spline !== null);
  await click(650, spline ?? 350);                          // eğrinin gövdesine tık → parça seçili
  const start = page.getByRole('group', { name: 'Başlangıç eklemi' });
  ok('eklem kuruldu (Sivri basılı)', (await start.getByRole('button', { name: 'Sivri' }).getAttribute('aria-pressed')) === 'true');
  await start.getByRole('button', { name: 'Teğet' }).click();
  ok('eklem teğet oldu', (await start.getByRole('button', { name: 'Teğet' }).getAttribute('aria-pressed')) === 'true');
  await shot('2-eklem');

  // ── Kontrol noktası ekleme (çift tık) ──
  const cy = await curveY(750, 330);
  await dblclick(750, cy ?? 330);
  ok('çift tık nokta seçti (Nokta kartı)', await page.getByTestId('vertex-card').isVisible());
  ok('x/y kutuları veri koordinatı gösteriyor', /^[-\d.]+$/.test(await page.getByLabel('x değeri').inputValue()));
  await page.getByLabel('x değeri').fill('6');
  await page.getByLabel('x değeri').press('Enter');
  ok('x yazarak girildi', (await page.getByLabel('x değeri').inputValue()) === '6');
  await page.keyboard.press('Escape');

  // ── Ok tuşu ve kutu seçimi, geri al ──
  await page.getByTestId('main-canvas').click({ position: { x: 5, y: 5 } });
  await drag([120, 560], [480, 640]);                       // doğrunun iki ucunu kutuyla seç
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await shot('3-kutu-ok');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  ok('geri al sayfa hatası vermedi', errors.length === 0, errors.join('\n'));

  // ── İkinci seri: kilit, gizle ──
  await page.getByRole('button', { name: '+ Yeni seri' }).click();
  await tool('Doğru (L)');
  await click(200, 200); await click(400, 200);
  await tool('Seç (V)');
  await page.getByRole('button', { name: 'Kilitle' }).nth(1).click();
  await page.getByTestId('main-canvas').click({ position: { x: 5, y: 5 } });
  await drag([150, 150], [450, 250]);
  ok('kilitli seriden kutu seçimi boş', !(await page.getByTestId('part-card').isVisible()) && !(await page.getByTestId('vertex-card').isVisible()));
  await page.getByRole('button', { name: 'Gizle' }).nth(1).click();
  await tool('Doğru (L)');
  await click(200, 300); await click(400, 300);
  ok('gizli etkin seri çizdirmez', await page.getByRole('alert').isVisible());
  await shot('4-seriler');

  // ── İngilizce ──
  await page.getByRole('button', { name: 'English' }).click();
  ok('EN: araç düğmesi', await page.getByRole('button', { name: 'Line (L)' }).isVisible());
  await shot('5-en');

  ok('konsolda hata yok', errors.length === 0, errors.join('\n'));
});
