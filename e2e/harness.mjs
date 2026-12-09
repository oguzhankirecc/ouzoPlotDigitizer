// E2E ortak altyapısı: vite sunucusu, tarayıcı, sentetik grafik ve tuval yardımcıları.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const out = join(root, 'e2e', 'out');
mkdirSync(out, { recursive: true });

let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch {
  console.error('`playwright` bulunamadı. Kur (npm i -D playwright) veya NODE_PATH ile makinedeki kurulumu göster.');
  process.exit(2);
}

export const PORT = 5199;
export const URL_ROOT = `http://localhost:${PORT}/`;

const checks = [];
export const ok = (name, cond, extra = '') => {
  checks.push({ name, cond });
  console.log(`${cond ? '✓' : '✗'} ${name}${cond ? '' : ` ${extra}`}`);
};

/**
 * Starts vite (the dev server, or with `{ preview: true }` the built `dist`) and runs
 * `fn({ browser })`; prints OK/BAŞARISIZ and exits.
 */
export async function run(fn, { preview = false } = {}) {
  const args = [...(preview ? ['preview'] : []), '--port', String(PORT), '--strictPort'];
  const server = spawn(join(root, 'node_modules/.bin/vite'), args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  const ready = new Promise((resolve, reject) => {
    server.stdout.on('data', d => { if (String(d).includes('Local')) resolve(); });
    server.on('exit', c => reject(new Error(`vite çıktı: ${c}`)));
    setTimeout(() => reject(new Error('vite zaman aşımı')), 30000);
  });
  let browser;
  try {
    await ready;
    browser = await chromium.launch();
    await fn({ browser });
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
}

/** A page in `context` with console errors collected; the app opened in Turkish. */
export async function openPage(context, url = URL_ROOT) {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.evaluate(() => localStorage.setItem('ouzo.lang', 'tr'));
  await page.reload();
  return { page, errors };
}

/**
 * Loads a synthetic 1000×800 chart (axes from (100,700) to (900,700) and (100,100)). With
 * `{ line: true }` it also holds a 3 px #d6336c line from (200,600) to (800,250) and a green sine curve;
 * `dashed` adds a 2 px #1c7ed6 dashed line (8 on, 6 off) from (150,680) to (850,560); `scatter` adds
 * ten #f08c00 discs of radius 5 at SCATTER.
 */
export async function uploadChart(page, { line = false, dashed = false, scatter = false } = {}) {
  await page.evaluate(async ({ line, dashed, scatter, discs }) => {
    const c = document.createElement('canvas');
    c.width = 1000; c.height = 800;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 1000, 800);
    g.strokeStyle = '#000'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(100, 100); g.lineTo(100, 700); g.lineTo(900, 700); g.stroke();
    if (line) {
      g.strokeStyle = '#d6336c'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(200, 600); g.lineTo(800, 250); g.stroke();
      g.strokeStyle = '#2b8a3e'; g.lineWidth = 2;
      g.beginPath();
      for (let x = 150; x <= 850; x += 2) g.lineTo(x, 450 + Math.sin((x - 150) / 60) * 120);
      g.stroke();
    }
    if (dashed) {
      g.strokeStyle = '#1c7ed6'; g.lineWidth = 2; g.setLineDash([8, 6]);
      g.beginPath(); g.moveTo(150, 680); g.lineTo(850, 560); g.stroke();
      g.setLineDash([]);
    }
    if (scatter) {
      g.fillStyle = '#f08c00';
      for (const d of discs) { g.beginPath(); g.arc(d.x, d.y, 5, 0, 2 * Math.PI); g.fill(); }
    }
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    const dt = new DataTransfer();
    dt.items.add(new File([blob], 'grafik.png', { type: 'image/png' }));
    const input = document.querySelector('[data-testid=file-input]');
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, { line, dashed, scatter, discs: SCATTER });
  await page.getByTestId('main-canvas').waitFor();
  await page.waitForFunction(() => document.querySelector('[data-testid=zoom-readout]'));
}

/** Centres of the scatter discs. */
export const SCATTER = Array.from({ length: 10 }, (_, k) => ({ x: 250 + k * 60, y: 150 + Math.round(30 * Math.sin(k)) }));

/** Canvas helpers in image coordinates (the image is fitted with a 24 px margin). */
export async function canvasTools(page) {
  const canvas = page.getByTestId('main-canvas');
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
      const ctx = document.querySelector('[data-testid=main-canvas]').getContext('2d');
      const dpr = window.devicePixelRatio || 1;
      let best = null;
      for (let dy = -40; dy <= 40; dy++) {
        const d = ctx.getImageData(Math.round((cx - left) * dpr), Math.round((cy + dy - top) * dpr), 1, 1).data;
        if (Math.abs(d[0] - 232) < 20 && Math.abs(d[1] - 89) < 25 && Math.abs(d[2] - 12) < 30 && (best === null || Math.abs(dy) < Math.abs(best))) best = dy;
      }
      return best;
    }, { cx: p.x, cy: p.y, left: box.x, top: box.y });
    return found === null ? null : y + found / scale;
  };
  const tool = name => page.getByRole('button', { name }).click();
  const shot = name => page.screenshot({ path: join(out, `${name}.png`) });
  /** The four calibration points and values: x 0…10 over px 100…900, y 0…60 over px 700…100. */
  const calibrate = async () => {
    for (const [x, y] of [[100, 700], [900, 700], [100, 700], [100, 100]]) await click(x, y);
    for (const [slot, v] of [['X1', '0'], ['X2', '10'], ['Y1', '0'], ['Y2', '60']]) await page.getByLabel(`${slot} değeri`).fill(v);
    await page.getByRole('button', { name: 'Bitti' }).click();
  };
  return { canvas, box, scale, P, click, dblclick, drag, readout, curveY, tool, shot, calibrate };
}
