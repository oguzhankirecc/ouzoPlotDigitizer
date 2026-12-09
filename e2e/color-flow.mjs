// M7 akış testi: damlalık, tolerans, eşleşme vurgusu ve snap — yalnız arayüz üzerinden;
// nokta ve kalibrasyon verisi otomatik kaydın (IndexedDB) içinden okunur.
// Çalıştır: node e2e/color-flow.mjs   (makinede kurulu `playwright` gerekir)
import { canvasTools, ok, openPage, run, uploadChart } from './harness.mjs';

/** The line in the chart: centre line from A to B. */
const A = { x: 200, y: 600 }, B = { x: 800, y: 250 };
const len = Math.hypot(B.x - A.x, B.y - A.y);
const normal = { x: -(B.y - A.y) / len, y: (B.x - A.x) / len };
const along = t => ({ x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t });
const lineDist = p => Math.abs((p.x - A.x) * normal.x + (p.y - A.y) * normal.y);

await run(async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const { page, errors } = await openPage(context);
  await uploadChart(page, { line: true });
  const { P, click, drag, tool, shot, calibrate, box } = await canvasTools(page);
  await calibrate();

  const saved = async () => {
    await page.waitForTimeout(1000);
    const text = await page.evaluate(() => new Promise(resolve => {
      const open = indexedDB.open('ouzoplot', 1);
      open.onsuccess = () => {
        const get = open.result.transaction('kv').objectStore('kv').get('last');
        get.onsuccess = () => resolve(get.result ?? null);
      };
    }));
    return text ? JSON.parse(text) : null;
  };
  const card = page.getByTestId('color-card');
  const matches = async () => Number(((await card.textContent()).match(/(\d+) piksel eşleşiyor/) ?? [])[1] ?? NaN);
  /** Highlight-blue pixels on the screen around image point p. */
  const bluish = async p => {
    const q = P(p.x, p.y);
    return page.evaluate(({ cx, cy, left, top }) => {
      const ctx = document.querySelector('[data-testid=main-canvas]').getContext('2d');
      const dpr = window.devicePixelRatio || 1;
      const d = ctx.getImageData(Math.round((cx - left) * dpr) - 6, Math.round((cy - top) * dpr) - 6, 13, 13).data;
      let n = 0;
      for (let k = 0; k < d.length; k += 4) if (d[k + 2] > 180 && d[k + 1] > 100 && d[k] < 140) n++;
      return n;
    }, { cx: q.x, cy: q.y, left: box.x, top: box.y });
  };

  // ── Damlalık ve vurgu ──
  await page.keyboard.press('i');
  ok('I damlalığı açtı, kart ipucu gösteriyor', (await card.textContent()).includes('Görselde çizginin rengine tıkla'));
  const mid = along(0.5);
  await click(mid.x, mid.y);
  await card.getByText(/piksel eşleşiyor/).waitFor();
  const color = (await saved())?.series[0]?.detect;
  ok('renk seçildi (#d6336c yakını)', color && /^#d[0-9a-f]3[0-9a-f]6[0-9a-f]$/.test(color.color) && color.tolerance === 25, JSON.stringify(color));
  const n25 = await matches();
  ok('eşleşen piksel sayısı > 0', n25 > 0, String(n25));
  await page.waitForTimeout(300);
  const blue = await bluish(along(0.3));
  ok('tuvalde vurgu pikselleri var', blue > 0, String(blue));
  ok('vurgu boş alanda yok', (await bluish({ x: 700, y: 600 })) === 0);
  await shot('10-damlalik-vurgu');

  const tol = page.getByLabel('Tolerans');
  await tol.fill('0');
  await page.waitForFunction(n => {
    const m = document.querySelector('[data-testid=color-card]')?.textContent.match(/(\d+) piksel eşleşiyor/);
    return m && Number(m[1]) < n;
  }, n25);
  ok('tolerans 0 → daha az piksel', (await matches()) < n25);
  await tol.fill('30');
  ok('tolerans 30 kaydedildi', (await saved()).series[0].detect.tolerance === 30);

  // ── Snap: nokta aracı, doğrunun 3–6 px yanına 8 tık ──
  await page.keyboard.press('g');
  ok('G snap açtı', (await page.getByRole('button', { name: 'Snap (G)' }).getAttribute('aria-pressed')) === 'true');
  await page.keyboard.press('p');
  // Away from where the sine curve crosses the line (t ≈ 0.09, 0.12, 0.52): there it covers the line's pixels.
  const ts = [0.2, 0.27, 0.34, 0.41, 0.6, 0.68, 0.76, 0.84];
  for (let k = 0; k < 8; k++) {
    const c = along(ts[k]);
    const off = (3 + (k % 4)) * (k % 2 ? 1 : -1);
    await click(c.x + normal.x * off, c.y + normal.y * off);
  }
  let pts = (await saved()).series[0].parts.flatMap(p => p.points ?? []);
  const dists = pts.map(lineDist);
  ok('8 nokta eklendi', pts.length === 8, String(pts.length));
  ok('KABUL: her nokta merkez hattına ≤ 0,5 px', dists.every(d => d <= 0.5), dists.map(d => d.toFixed(2)).join(' '));
  await shot('11-snap-noktalar');

  // ── Snap'li boş alan tıkı kaymaz; snap kapalı tık yerinde kalır ──
  await click(600, 620);
  pts = (await saved()).series[0].parts.flatMap(p => p.points ?? []);
  const empty = pts.at(-1);
  ok('boş alanda nokta kaymadı', pts.length === 9 && Math.abs(empty.x - 600) < 1 && Math.abs(empty.y - 620) < 1, JSON.stringify(empty));
  await page.keyboard.press('g');
  const off = along(0.45);
  await click(off.x + normal.x * 4, off.y + normal.y * 4);
  pts = (await saved()).series[0].parts.flatMap(p => p.points ?? []);
  ok('snap kapalıyken nokta tıklanan yerde', Math.abs(lineDist(pts.at(-1)) - 4) < 1, lineDist(pts.at(-1)).toFixed(2));

  // ── Kalibrasyon: X1'i eksenin 4 px üstüne sürükle → eksene oturur ──
  await page.keyboard.press('g');
  await tool('Kalibrasyon (C)');
  await drag([100, 700], [300, 696]);
  const cal = (await saved()).calibration;
  ok('X1 eksen çizgisine oturdu', Math.abs(cal.x.p1.x - 300) < 1.5 && Math.abs(cal.x.p1.y - 700) <= 0.5, JSON.stringify(cal.x.p1));
  await shot('12-kalibrasyon-snap');

  // ── İngilizce ──
  await page.keyboard.press('Escape');
  await page.keyboard.press('i');
  await page.evaluate(() => localStorage.setItem('ouzo.lang', 'en'));
  await page.reload();
  await page.getByTestId('main-canvas').waitFor();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Eyedropper (I)' }).click();
  ok('EN: kart başlığı ve tolerans', (await page.getByTestId('color-card').textContent()).includes('Line colour') && (await page.getByLabel('Tolerance').count()) === 1);
  await page.getByTestId('color-card').getByText(/matching pixels/).waitFor();
  ok('EN: eşleşen piksel metni', true);

  ok('konsolda hata yok', errors.length === 0, errors.join('\n'));
});
