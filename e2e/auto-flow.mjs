// M8 akış testi: otomatik çıkarma (eğri, ham nokta, işaretçi modları, arama alanı) — yalnız arayüz
// üzerinden; sonuç otomatik kaydın (IndexedDB) içinden okunur, spline örnekleri uygulamanın kendi
// spline modülüyle alınır.
// Çalıştır: node e2e/auto-flow.mjs   (makinede kurulu `playwright` gerekir)
import { canvasTools, ok, openPage, run, SCATTER, uploadChart } from './harness.mjs';

const segDist = (p, a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
};
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
const LINE = [{ x: 200, y: 600 }, { x: 800, y: 250 }];
const DASHED = [{ x: 150, y: 680 }, { x: 850, y: 560 }];
const along = ([a, b], s) => {
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  return { x: a.x + (b.x - a.x) * s / l, y: a.y + (b.y - a.y) * s / l };
};

await run(async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const { page, errors } = await openPage(context);
  await uploadChart(page, { line: true, dashed: true, scatter: true });
  const { click, drag, tool, shot, calibrate } = await canvasTools(page);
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
    return JSON.parse(text);
  };
  const dense = controls => page.evaluate(async c => (await import('/src/core/spline.ts')).splineToPolyline(c), controls);
  const card = page.getByTestId('auto-card');
  /** Çıkar → (önizleme) → Seriye ekle; `expect` the message after adding (or "bulunamadı"). */
  const runExtract = async expect => {
    await card.getByRole('button', { name: 'Çıkar', exact: true }).click();
    if (/bulunamadı/.test(expect)) { await card.getByText(expect).waitFor(); return; }
    await card.getByTestId('auto-preview').waitFor();
    await card.getByRole('button', { name: 'Seriye ekle' }).click();
    await card.getByText(expect).waitFor();
  };

  // ── Eğri modu: düz çizgi ──
  await page.keyboard.press('a');
  ok('A otomatik aracı açtı', (await card.count()) === 1);
  const mid = along(LINE, 350);
  await click(mid.x, mid.y);
  // Önizleme: Çıkar seriye bir şey eklemez; Vazgeç atar.
  await card.getByRole('button', { name: 'Çıkar', exact: true }).click();
  await card.getByTestId('auto-preview').waitFor();
  ok('önizleme kartta: 1 parça bulundu', (await card.getByTestId('auto-preview').textContent()).includes('1 parça bulundu'));
  ok('önizleme projeye girmedi', ((await saved()).series[0]?.parts.length ?? 0) === 0);
  await shot('13a-otomatik-onizleme');
  await card.getByRole('button', { name: 'Vazgeç' }).click();
  ok('Vazgeç önizlemeyi attı', (await card.getByTestId('auto-preview').count()) === 0);
  await runExtract('1 parça seriye eklendi');
  let s = (await saved()).series[0];
  ok('tek spline parçası', s.parts.length === 1 && s.parts[0].type === 'spline', JSON.stringify(s.parts.map(p => p.type)));
  let samples = await dense(s.parts[0].controls);
  let m = mean(samples.map(p => segDist(p, ...LINE)));
  ok('KABUL eğri: doğruya ortalama ≤ 0,5 px', m <= 0.5, m.toFixed(3));
  ok('spline uçları doğrunun uçlarında', segDist(s.parts[0].controls[0], ...LINE) < 1 && Math.abs(s.parts[0].controls[0].x - 200) < 3 && Math.abs(s.parts[0].controls.at(-1).x - 800) < 3,
    JSON.stringify([s.parts[0].controls[0], s.parts[0].controls.at(-1)]));
  await shot('13-otomatik-egri');

  // ── Ham nokta modu, N = 15 ──
  await card.getByLabel('Mod').selectOption('raw');
  const n = card.getByLabel('Nokta sayısı (N)');
  await n.fill('15'); await n.press('Enter');
  await runExtract('1 parça seriye eklendi');
  s = (await saved()).series[0];
  ok('ham mod sonucu öncekinin yanına eklendi: spline + 15 nokta', s.parts.length === 2 && s.parts[0].type === 'spline' && s.parts[1].points?.length === 15);
  m = mean(s.parts[1].points.map(p => segDist(p, ...LINE)));
  ok('KABUL ham: doğruya ortalama ≤ 0,5 px', m <= 0.5, m.toFixed(3));

  // ── Kesik çizgi, eğri modu, yeni seri ──
  await page.getByRole('button', { name: '+ Yeni seri' }).click();
  const dash = along(DASHED, 14 * 20 + 4);
  await click(dash.x, dash.y);
  await runExtract('1 parça seriye eklendi');
  s = (await saved()).series[1];
  ok('kesik çizgi tek spline', s.parts.length === 1 && s.parts[0].type === 'spline', String(s.parts.length));
  samples = await dense(s.parts[0].controls);
  m = mean(samples.map(p => segDist(p, ...DASHED)));
  ok('KABUL kesik çizgi: ortalama ≤ 0,5 px', m <= 0.5, m.toFixed(3));
  ok('kesik çizgi baştan sona', Math.abs(s.parts[0].controls[0].x - 150) < 4 && Math.abs(s.parts[0].controls.at(-1).x - 850) < 12,
    JSON.stringify([s.parts[0].controls[0], s.parts[0].controls.at(-1)]));

  // ── İşaretçiler ──
  await page.getByRole('button', { name: '+ Yeni seri' }).click();
  await click(SCATTER[3].x, SCATTER[3].y);
  await card.getByLabel('Mod').selectOption('markers');
  await runExtract('1 parça seriye eklendi');
  s = (await saved()).series[2];
  const pts = s.parts[0]?.points ?? [];
  const err = pts.map((p, k) => Math.hypot(p.x - SCATTER[k].x, p.y - SCATTER[k].y));
  ok('10 işaretçi bulundu', pts.length === 10, String(pts.length));
  ok('KABUL işaretçi: her merkez ≤ 0,5 px', err.length === 10 && err.every(e => e <= 0.5), err.map(e => e.toFixed(2)).join(' '));
  await shot('14-otomatik-isaretci');

  // ── Arama alanı ──
  await drag([220, 100], [520, 220]);
  ok('alan kartta görünür', (await page.getByTestId('area-summary').textContent()).includes('1 alan'));
  await runExtract('1 parça seriye eklendi');
  const fewer = (await saved()).series[2].parts;
  ok('alanla 5 işaretçi, öncekiler silinmeden yanına eklendi', fewer.length === 2 && fewer[0].points.length === 10 && fewer[1].points.length === 5, JSON.stringify(fewer.map(p => p.points?.length)));
  await shot('15-otomatik-alan');
  await page.keyboard.press('Control+z');
  const back = (await saved()).series[2].parts;
  ok('Ctrl+Z yalnız son eklemeyi geri aldı', back.length === 1 && back[0].points.length === 10, JSON.stringify(back.map(p => p.points?.length)));

  // ── Tümünü temizle; bulunamadı ──
  await card.getByRole('button', { name: 'Tümünü temizle' }).click();
  ok('alan temizlendi', (await card.textContent()).includes('Tüm görsel'));
  await drag([150, 300], [230, 330]);
  await runExtract('Bu renkte çizgi bulunamadı');
  const kept = (await saved()).series[2].parts;
  ok('bulunamadı: önceki 10 işaretçi yerinde', kept.length === 1 && kept[0].points.length === 10);

  // ── İngilizce ──
  await tool('Seç (V)');
  await page.evaluate(() => localStorage.setItem('ouzo.lang', 'en'));
  await page.reload();
  await page.getByTestId('main-canvas').waitFor();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Auto (A)' }).click();
  ok('EN: kart metinleri', (await page.getByTestId('auto-card').textContent()).includes('Auto extraction')
    && (await page.getByRole('button', { name: 'Extract', exact: true }).count()) === 1);

  ok('konsolda hata yok', errors.length === 0, errors.join('\n'));
});
