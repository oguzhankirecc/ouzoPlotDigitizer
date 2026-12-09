// PWA simgelerini favicon.svg'den üretir: public/icons/icon-192.png, icon-512.png, maskable-512.png
// Çalıştır: node scripts/make-icons.mjs   (makinede kurulu `playwright` gerekir)
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { root } from '../e2e/harness.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const svg = readFileSync(join(root, 'public', 'favicon.svg'), 'utf8');
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, pad] of [['icon-192.png', 192, 0], ['icon-512.png', 512, 0], ['maskable-512.png', 512, 0.12]]) {
  await page.setViewportSize({ width: size, height: size });
  const inner = Math.round(size * (1 - 2 * pad));
  await page.setContent(`<body style="margin:0;background:${pad ? "#1f2430" : "transparent"};display:grid;place-items:center;height:${size}px">
    <div style="width:${inner}px;height:${inner}px">${svg.replace('<svg ', `<svg width="${inner}" height="${inner}" `)}</div></body>`);
  await page.screenshot({ path: join(root, 'public', 'icons', name), omitBackground: pad === 0 });
}
await browser.close();
console.log('OK');
