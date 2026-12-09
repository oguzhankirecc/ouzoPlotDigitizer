// M6 akış testi: serbest çizim ve yumuşatma kaydırıcısı — yalnız arayüz üzerinden;
// parça verisi, otomatik kaydın (IndexedDB) içinden okunur.
// Çalıştır: node e2e/freehand-flow.mjs   (makinede kurulu `playwright` gerekir)
import { canvasTools, ok, openPage, run, uploadChart } from './harness.mjs';

await run(async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const { page, errors } = await openPage(context);
  await uploadChart(page);
  const { P, click, tool, shot, calibrate } = await canvasTools(page);
  await calibrate();

  /** The parts of the first series as the autosave holds them. */
  const saved = async () => {
    await page.waitForTimeout(1000);
    const text = await page.evaluate(() => new Promise(resolve => {
      const open = indexedDB.open('ouzoplot', 1);
      open.onsuccess = () => {
        const get = open.result.transaction('kv').objectStore('kv').get('last');
        get.onsuccess = () => resolve(get.result ?? null);
      };
    }));
    return text ? JSON.parse(text).series.map(s => s.parts) : [];
  };
  const stroke = async (yOffset, steps = 60) => {
    const first = P(150, 400 + yOffset);
    await page.mouse.move(first.x, first.y);
    await page.mouse.down();
    for (let i = 1; i <= steps; i++) {
      const p = P(150 + (i * 700) / steps, 400 + yOffset + Math.sin((i / steps) * 6) * 120);
      await page.mouse.move(p.x, p.y);
    }
    await page.mouse.up();
  };
  const slider = page.getByLabel('Yumuşatma');
  const setSlider = async v => { await slider.fill(String(v)); };

  // ── İlk çizim ──
  await tool('Serbest (F)');
  ok('kart ve kaydırıcı görünür, varsayılan 75', (await slider.inputValue()) === '75');
  await stroke(0);
  await page.getByText('Eğri · N=20').waitFor();
  let parts = (await saved())[0];
  ok('tek eğri parçası, kontrol ≤ 12', parts.length === 1 && parts[0].type === 'spline' && parts[0].controls.length <= 12 && parts[0].controls.length > 3, JSON.stringify(parts?.[0]?.controls?.length));
  const ends = [parts[0].controls[0], parts[0].controls.at(-1)];
  await shot('8-serbest-75');

  // ── Kaydırıcı son çizimi yeniden uydurur ──
  await setSlider(0);
  const dense = (await saved())[0][0].controls;
  await setSlider(100);
  const sparse = (await saved())[0][0].controls;
  ok('0 → çok, 100 → az kontrol noktası', dense.length > 12 && dense.length <= 40 && sparse.length === 3, `${dense.length}/${sparse.length}`);
  ok('uç noktalar aynı kaldı', [dense, sparse].every(c => c[0].x === ends[0].x && c[0].y === ends[0].y && c.at(-1).x === ends[1].x && c.at(-1).y === ends[1].y));
  await setSlider(0);
  await shot('8-serbest-0');

  // ── Ctrl+Z tek adımda tüm çizimi kaldırır; Ctrl+Y geri getirir ──
  await page.keyboard.press('Control+z');
  ok('Ctrl+Z çizimi (ve otomatik seriyi) tamamen kaldırdı', (await page.getByText('Henüz seri yok').count()) === 1);
  await page.keyboard.press('Control+y');
  ok('Ctrl+Y geri getirdi', (await page.getByText('Eğri · N=20').count()) === 1);

  // ── Düzenle: N=30; ikinci çizim kaydırıcıyla ilkini bozmaz ──
  await tool('Seç (V)');
  await page.getByText('Eğri · N=20').click();
  const n = page.getByLabel('Nokta sayısı (N)');
  await n.fill('30'); await n.press('Enter');
  const firstControls = (await saved())[0][0].controls;
  await tool('Serbest (F)');
  await stroke(200, 40);
  await setSlider(100);
  const after = (await saved())[0];
  ok('ikinci parça eklendi', after.length === 2);
  ok('düzenlenen ilk parça aynen kaldı', JSON.stringify(after[0].controls) === JSON.stringify(firstControls) && after[0].n === 30);
  ok('ikinci parça kaydırıcıyla seyrekleşti', after[1].controls.length <= 3);

  // ── Tık parça eklemez; F kısayolu ──
  await click(300, 650);
  ok('tık parça eklemedi', (await saved())[0].length === 2);
  await tool('Seç (V)');
  await page.keyboard.press('f');
  ok('F tuşu serbest aracı açtı', (await page.getByRole('button', { name: 'Serbest (F)' }).getAttribute('aria-pressed')) === 'true');
  await shot('9-serbest-iki-parca');

  ok('konsolda hata yok', errors.length === 0, errors.join('\n'));
});
