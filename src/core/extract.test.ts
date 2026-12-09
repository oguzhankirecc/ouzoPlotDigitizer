import { blank, curve, drawPolyline, meanDistance } from '../test/raster';
import type { Rgb } from './color';
import { columnRuns, maskInArea, traceChains } from './extract';

const RED: Rgb = [214, 51, 108];

test('maskInArea alan dışını sıfırlar', () => {
  const img = blank(20, 20);
  drawPolyline(img, [{ x: 0, y: 10 }, { x: 20, y: 10 }], 3, RED);
  const all = maskInArea(img, RED, 25, null);
  const part = maskInArea(img, RED, 25, { x: 5, y: 0, width: 5, height: 20 });
  expect(all.count).toBe(40);
  expect(part.count).toBe(10);
  expect(part.mask[10 * 20 + 4]).toBe(0);
  expect(part.mask[10 * 20 + 5]).toBe(1);
});

test('maskInArea görsel dışındaki alan → boş', () => {
  const img = blank(10, 10);
  expect(maskInArea(img, [255, 255, 255], 0, { x: 20, y: 20, width: 5, height: 5 }).count).toBe(0);
});

test('columnRuns: 1 px boşluk birleşir, 2 px ayrı kalır', () => {
  const w = 1, h = 12;
  const mask = new Uint8Array(w * h);
  for (const j of [1, 2, 4, 5, 8, 9]) mask[j] = 1;
  expect(columnRuns(mask, w, h, 0, 0, h - 1)).toEqual([{ start: 1, end: 5 }, { start: 8, end: 9 }]);
});

const chainsOf = (img: ReturnType<typeof blank>) => {
  const { mask } = maskInArea(img, RED, 25, null);
  return traceChains(mask, img.width, img.height, null);
};

test('düz çizgi → tek zincir, merkez hattında', () => {
  const img = blank(200, 150);
  const truth = [{ x: 20, y: 120 }, { x: 180, y: 30 }];
  drawPolyline(img, truth, 3, RED);
  const chains = chainsOf(img);
  expect(chains).toHaveLength(1);
  expect(chains[0].length).toBeGreaterThan(150);
  expect(meanDistance(chains[0], truth)).toBeLessThan(0.35);
});

test('kesik çizgi → tek zincir', () => {
  const img = blank(220, 100);
  for (let x = 10; x < 210; x += 14) drawPolyline(img, [{ x, y: 50 + x * 0.1 }, { x: x + 8, y: 50 + (x + 8) * 0.1 }], 2, RED);
  const chains = chainsOf(img);
  expect(chains).toHaveLength(1);
  expect(chains[0][0].x).toBeLessThan(13);
  expect(chains[0].at(-1)!.x).toBeGreaterThan(200);
});

test('iki ayrı çizgi → iki zincir', () => {
  const img = blank(200, 200);
  drawPolyline(img, [{ x: 10, y: 50 }, { x: 190, y: 60 }], 3, RED);
  drawPolyline(img, [{ x: 10, y: 150 }, { x: 190, y: 140 }], 3, RED);
  expect(chainsOf(img)).toHaveLength(2);
});

test('X kesişmesi → iki zincir, her biri kendi doğrusunda düz devam eder', () => {
  const img = blank(220, 220);
  const a = [{ x: 10, y: 20 }, { x: 210, y: 200 }], b = [{ x: 10, y: 200 }, { x: 210, y: 20 }];
  drawPolyline(img, a, 3, RED);
  drawPolyline(img, b, 3, RED);
  const chains = chainsOf(img);
  expect(chains).toHaveLength(2);
  const down = chains.find(c => c[0].y < 100)!, up = chains.find(c => c[0].y > 100)!;
  expect(down.at(-1)!.x).toBeGreaterThan(200);
  expect(up.at(-1)!.x).toBeGreaterThan(200);
  expect(meanDistance(down, a)).toBeLessThan(1);
  expect(meanDistance(up, b)).toBeLessThan(1);
});

test('sinüs eğrisi tek zincir', () => {
  const img = blank(400, 200);
  const truth = curve(x => 100 + 60 * Math.sin(x / 40), 10, 390);
  drawPolyline(img, truth, 2, RED);
  const chains = chainsOf(img);
  expect(chains).toHaveLength(1);
  expect(meanDistance(chains[0], truth)).toBeLessThan(0.5);
});

test('10 sütundan kısa leke ve dikey çizgi zincir olmaz; boş maske → []', () => {
  const img = blank(100, 100);
  drawPolyline(img, [{ x: 40, y: 40 }, { x: 46, y: 40 }], 3, RED);
  drawPolyline(img, [{ x: 80, y: 5 }, { x: 80, y: 95 }], 2, RED);
  expect(chainsOf(img)).toEqual([]);
  expect(chainsOf(blank(30, 30))).toEqual([]);
});

test('alan verilince yalnız alan sütunları taranır', () => {
  const img = blank(200, 100);
  drawPolyline(img, [{ x: 10, y: 50 }, { x: 190, y: 50 }], 3, RED);
  const { mask } = maskInArea(img, RED, 25, null);
  const [c] = traceChains(mask, 200, 100, { x: 50, y: 0, width: 50, height: 100 });
  expect(c[0].x).toBeCloseTo(50.5, 6);
  expect(c.at(-1)!.x).toBeCloseTo(99.5, 6);
});
