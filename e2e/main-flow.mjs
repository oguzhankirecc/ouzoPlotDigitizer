// M4 ana akış testi: tarayıcıda, yalnız arayüz üzerinden.
// Çalıştır: node e2e/main-flow.mjs   (makinede kurulu `playwright` gerekir)
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'e2e', 'out');
mkdirSync(out, { recursive: true });

let chromium;
try {
  const require = createRequire(import.meta.url);
  ({ chromium } = require('playwright'));
} catch {
  console.error('`playwright` bulunamadı. Kur (npm i -D playwright) veya NODE_PATH ile makinedeki kurulumu göster.');
  process.exit(2);
}

const PORT = 5199;
const server = spawn('node_modules/.bin/vite', ['--port', String(PORT), '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
const ready = new Promise((resolve, reject) => {
  server.stdout.on('data', d => { if (String(d).includes('Local')) resolve(); });
  server.on('exit', c => reject(new Error(`vite çıktı: ${c}`)));
  setTimeout(() => reject(new Error('vite zaman aşımı')), 30000);
});

const checks = [];
const ok = (name, cond, extra = '') => {
  checks.push({ name, cond });
  console.log(`${cond ? '✓' : '✗'} ${name}${cond ? '' : ` ${extra}`}`);
};

let browser;
try {
  await ready;
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://localhost:${PORT}/`);
  await page.evaluate(() => localStorage.setItem('ouzo.lang', 'tr'));
  await page.reload();

  // Sentetik 1000×800 grafik: eksenler (100,700)–(900,700) ve (100,700)–(100,100).
  await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 1000; c.height = 800;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 1000, 800);
    g.strokeStyle = '#000'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(100, 100); g.lineTo(100, 700); g.lineTo(900, 700); g.stroke();
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    const dt = new DataTransfer();
    dt.items.add(new File([blob], 'grafik.png', { type: 'image/png' }));
    const input = document.querySelector('[data-testid=file-input]');
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  const canvas = page.getByTestId('main-canvas');
  await canvas.waitFor();
  await page.waitForFunction(() => document.querySelector('[data-testid=zoom-readout]'));

  const box = await canvas.boundingBox();
  const scale = Math.min((box.width - 48) / 1000, (box.height - 48) / 800);
  const P = (x, y) => ({
    x: box.x + (box.width - 1000 * scale) / 2 + x * scale,
    y: box.y + (box.height - 800 * scale) / 2 + y * scale,
  });
  const click = async (x, y, o = {}) => { const p = P(x, y); await page.mouse.click(p.x, p.y, o); };
  const dblclick = async (x, y) => { const p = P(x, y); await page.mouse.dblclick(p.x, p.y); };
  const drag = async (a, b, steps = 8) => {
    const p = P(...a), q = P(...b);
    await page.mouse.move(p.x, p.y); await page.mouse.down();
    await page.mouse.move(q.x, q.y, { steps }); await page.mouse.up();
  };
  const readout = async (x, y) => {
    const p = P(x, y);
    await page.mouse.move(p.x, p.y);
    return page.getByTestId('cursor-readout').textContent();
  };
  /** Series-coloured pixel nearest to (x, y) in the same column, in image coordinates. */
  const curveY = async (x, y) => {
    const p = P(x, y);
    const found = await page.evaluate(({ cx, cy, left, top }) => {
      const cv = document.querySelector('[data-testid=main-canvas]');
      const ctx = cv.getContext('2d');
      const dpr = window.devicePixelRatio || 1;
      let best = null;
      for (let dy = -40; dy <= 40; dy++) {
        const px = Math.round((cx - left) * dpr), py = Math.round((cy + dy - top) * dpr);
        const d = ctx.getImageData(px, py, 1, 1).data;
        if (Math.abs(d[0] - 232) < 20 && Math.abs(d[1] - 89) < 25 && Math.abs(d[2] - 12) < 30 && (best === null || Math.abs(dy) < Math.abs(best))) best = dy;
      }
      return best;
    }, { cx: p.x, cy: p.y, left: box.x, top: box.y });
    return found === null ? null : y + found / scale;
  };
  const tool = name => page.getByRole('button', { name }).click();
  const shot = name => page.screenshot({ path: join(out, `${name}.png`) });

  // ── Kalibrasyon ──
  for (const [x, y] of [[100, 700], [900, 700], [100, 700], [100, 100]]) await click(x, y);
  for (const [slot, v] of [['X1', '0'], ['X2', '10'], ['Y1', '0'], ['Y2', '60']]) await page.getByLabel(`${slot} değeri`).fill(v);
  await page.getByRole('button', { name: 'Bitti' }).click();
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
} catch (e) {
  console.error(e);
  checks.push({ name: 'betik hatasız', cond: false });
} finally {
  await browser?.close();
  server.kill();
}
const failed = checks.filter(c => !c.cond);
console.log(failed.length === 0 ? 'OK' : `BAŞARISIZ: ${failed.map(c => c.name).join('; ')}`);
process.exit(failed.length === 0 ? 0 : 1);
