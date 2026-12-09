// Örnek projeyi üretir: public/examples/ornek.ouzoplot.json
// Grafiği tarayıcı tuvalinde çizer, eğriyi uygulamanın kendi otomatik çıkarmasıyla bulur.
// Çalıştır: node scripts/make-example.mjs   (makinede kurulu `playwright` gerekir)
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ok, openPage, root, run } from '../e2e/harness.mjs';

await run(async ({ browser }) => {
  const { page, errors } = await openPage(await browser.newContext());
  const text = await page.evaluate(async () => {
    const W = 900, H = 600, X0 = 100, X1 = 850, Y0 = 520, Y1 = 70;
    const px = x => X0 + (X1 - X0) * x / 10, py = y => Y0 + (Y1 - Y0) * y / 50;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#e3e5ea'; g.lineWidth = 1;
    for (let x = 1; x <= 10; x++) { g.beginPath(); g.moveTo(px(x), Y0); g.lineTo(px(x), Y1); g.stroke(); }
    for (let y = 10; y <= 50; y += 10) { g.beginPath(); g.moveTo(X0, py(y)); g.lineTo(X1, py(y)); g.stroke(); }
    g.strokeStyle = '#000'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(X0, Y1); g.lineTo(X0, Y0); g.lineTo(X1, Y0); g.stroke();
    g.fillStyle = '#000'; g.font = '16px sans-serif'; g.textAlign = 'center';
    for (let x = 0; x <= 10; x += 2) g.fillText(String(x), px(x), Y0 + 24);
    g.textAlign = 'right';
    for (let y = 0; y <= 50; y += 10) g.fillText(String(y), X0 - 10, py(y) + 5);
    g.textAlign = 'center';
    g.fillText('Zaman (dk) / Time (min)', (X0 + X1) / 2, Y0 + 56);
    g.font = 'bold 18px sans-serif';
    g.fillText('Örnek ısınma eğrisi / Example warm-up curve', (X0 + X1) / 2, 40);
    const f = x => 8 + 34 * (1 - Math.exp(-x / 2.6)) + 1.5 * Math.sin(x * 1.7);
    g.strokeStyle = '#d6336c'; g.lineWidth = 3;
    g.beginPath();
    for (let x = 0; x <= 10.0001; x += 0.05) g.lineTo(px(x), py(f(x)));
    g.stroke();
    g.fillStyle = '#1c7ed6';
    for (let x = 0.5; x < 10; x += 1) { g.beginPath(); g.arc(px(x), py(6 + 3.6 * x + (x % 2 ? 1.5 : -1.5)), 5, 0, 2 * Math.PI); g.fill(); }

    const { extract } = await import('/src/core/extract.ts');
    const model = await import('/src/core/model.ts');
    const { serializeProject } = await import('/src/core/projectFile.ts');
    const img = { width: W, height: H, data: g.getImageData(0, 0, W, H).data };
    const area = { x: X0 + 4, y: Y1, width: X1 - X0, height: Y0 - Y1 - 4 };
    const curve = extract(img, { color: [214, 51, 108], tolerance: 25, area, mode: 'curve', n: 20 });
    const marks = extract(img, { color: [28, 126, 214], tolerance: 25, area, mode: 'markers', n: 20 });
    const s1 = { ...model.createSeries('Ölçüm', '#e8590c'), parts: curve.parts.map(c => model.splineOf(c, 21)) };
    s1.detect = { color: '#d6336c', tolerance: 25, area, mode: 'curve', parts: s1.parts.map(p => p.id) };
    const s2 = { ...model.createSeries('Noktalar', '#1971c2'), parts: marks.parts.map(p => model.pointsOf(p)) };
    s2.detect = { color: '#1c7ed6', tolerance: 25, area, mode: 'markers', parts: s2.parts.map(p => p.id) };
    const project = {
      ...model.createProject(),
      image: { name: 'ornek.png', dataUrl: c.toDataURL('image/png') },
      calibration: {
        x: { p1: { x: X0, y: Y0 }, v1: 0, p2: { x: X1, y: Y0 }, v2: 10, scale: 'linear' },
        y: { p1: { x: X0, y: Y0 }, v1: 0, p2: { x: X0, y: Y1 }, v2: 50, scale: 'linear' },
      },
      series: [s1, s2],
    };
    return { text: serializeProject(project), curves: curve.parts.length, marks: marks.parts[0]?.length ?? 0 };
  });
  ok('eğri tek parça', text.curves === 1, String(text.curves));
  ok('10 işaretçi', text.marks === 10, String(text.marks));
  writeFileSync(join(root, 'public', 'examples', 'ornek.ouzoplot.json'), text.text);
  ok('konsolda hata yok', errors.length === 0, errors.join('\n'));
});
