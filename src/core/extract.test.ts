import { blank, curve, drawDisc, drawPolyline, meanDistance } from '../test/raster';
import type { Vec2 } from './types';
import type { Rgb } from './color';
import { columnRuns, extract, findMarkers, fitSpline, maskInArea, resampleArc, traceChains } from './extract';
import { splineToPolyline } from './spline';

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

// ── Task 2 ──

const BLUE: Rgb = [28, 126, 214];

test('fitSpline: düz zincir → 2 kontrol', () => {
  const pts = curve(x => 10 + x * 0.5, 0, 200);
  expect(fitSpline(pts)).toHaveLength(2);
});

test('fitSpline: sinüs → sapma ≤ 1 px, ≤ 40 kontrol', () => {
  const pts = curve(x => 100 + 60 * Math.sin(x / 40), 0, 400);
  const c = fitSpline(pts);
  expect(c.length).toBeLessThanOrEqual(40);
  expect(c.length).toBeGreaterThan(4);
  const dense = splineToPolyline(c);
  for (const p of pts) expect(meanDistance([p], dense)).toBeLessThanOrEqual(1);
});

test('fitSpline: 1 nokta → []', () => {
  expect(fitSpline([{ x: 1, y: 1 }])).toEqual([]);
});

test('resampleArc: n nokta, uçlar aynı, aralıklar eşit', () => {
  const pts = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 30 }];
  const r = resampleArc(pts, 5);
  expect(r).toHaveLength(5);
  expect(r[0]).toEqual({ x: 0, y: 0 });
  expect(r[4]).toEqual({ x: 10, y: 30 });
  for (let k = 1; k < 5; k++) expect(Math.hypot(r[k].x - r[k - 1].x, r[k].y - r[k - 1].y)).toBeCloseTo(10, 6);
});

test('findMarkers: daireler bulunur, çizgi ve tek piksel atılır', () => {
  const img = blank(300, 200);
  const centres = Array.from({ length: 12 }, (_, k) => ({ x: 20.3 + k * 22, y: 60 + (k % 3) * 30.7 }));
  for (const c of centres) drawDisc(img, c, 4, BLUE);
  drawPolyline(img, [{ x: 10, y: 180 }, { x: 290, y: 170 }], 2, BLUE);
  img.data.set([...BLUE, 255], (5 * 300 + 5) * 4);
  const { mask } = maskInArea(img, BLUE, 25, null);
  const found = findMarkers(mask, 300, 200, null);
  expect(found).toHaveLength(12);
  found.forEach((p, k) => expect(Math.hypot(p.x - centres[k].x, p.y - centres[k].y)).toBeLessThanOrEqual(0.5));
});

describe('KABUL: üretilmiş grafiklerde ortalama hata ≤ 0,5 px', () => {
  const opts = (mode: 'curve' | 'raw' | 'markers', color: Rgb = RED) => ({ color, tolerance: 25, areas: [], mode, n: 20 });
  const sampled = (r: ReturnType<typeof extract>) =>
    r.kind === 'splines' ? r.parts.map(c => splineToPolyline(c)) : r.parts;
  const cases: Array<[string, (img: ReturnType<typeof blank>) => Vec2[]]> = [
    ['düz çizgi', img => { const t = [{ x: 30, y: 260 }, { x: 370, y: 40 }]; drawPolyline(img, t, 3, RED); return t; }],
    ['kesik çizgi', img => {
      const f = (x: number) => 200 - x * 0.3;
      for (let x = 30; x < 370; x += 14) drawPolyline(img, [{ x, y: f(x) }, { x: x + 8, y: f(x + 8) }], 2, RED);
      return curve(f, 30, 378);
    }],
    ['sinüs', img => { const t = curve(x => 150 + 90 * Math.sin(x / 50), 20, 380); drawPolyline(img, t, 2, RED); return t; }],
  ];
  for (const [name, draw] of cases) {
    for (const mode of ['curve', 'raw'] as const) {
      test(`${name} · ${mode}`, () => {
        const img = blank(400, 300);
        const truth = draw(img);
        const r = extract(img, opts(mode));
        expect(r.parts).toHaveLength(1);
        if (mode === 'raw') expect(r.parts[0]).toHaveLength(20);
        expect(meanDistance(sampled(r)[0], truth)).toBeLessThanOrEqual(0.5);
      });
    }
  }
  test('scatter · markers', () => {
    const img = blank(400, 300);
    const centres = Array.from({ length: 15 }, (_, k) => ({ x: 25.5 + k * 24.2, y: 150 + 100 * Math.sin(k / 2.3) }));
    for (const c of centres) drawDisc(img, c, 5, BLUE);
    const r = extract(img, opts('markers', BLUE));
    expect(r.kind).toBe('points');
    expect(r.parts).toHaveLength(1);
    expect(r.parts[0]).toHaveLength(15);
    r.parts[0].forEach((p, k) => expect(Math.hypot(p.x - centres[k].x, p.y - centres[k].y)).toBeLessThanOrEqual(0.5));
  });
  test('alan eksen çizgilerini dışarıda bırakır', () => {
    const img = blank(400, 300);
    const BLACK: Rgb = [0, 0, 0];
    drawPolyline(img, [{ x: 20, y: 20 }, { x: 20, y: 280 }, { x: 380, y: 280 }], 2, BLACK);
    const truth = curve(x => 150 + 50 * Math.sin(x / 40), 40, 370);
    drawPolyline(img, truth, 2, BLACK);
    const all = extract(img, { ...opts('curve', BLACK) });
    expect(all.parts.length).toBeGreaterThan(1);
    const inner = extract(img, { ...opts('curve', BLACK), areas: [{ type: 'rect', x: 30, y: 10, width: 360, height: 260 }] });
    expect(inner.parts).toHaveLength(1);
    expect(meanDistance(splineToPolyline(inner.parts[0]), truth)).toBeLessThanOrEqual(0.5);
  });
  test('boş görsel, 1 px görsel ve dışarıdaki alan → parça yok', () => {
    expect(extract(blank(50, 50), opts('curve')).parts).toEqual([]);
    expect(extract(blank(1, 1), opts('raw')).parts).toEqual([]);
    expect(extract(blank(1, 1), opts('markers')).parts).toEqual([]);
    expect(extract(blank(50, 50), { ...opts('curve'), areas: [{ type: 'rect', x: 100, y: 100, width: 5, height: 5 }] }).parts).toEqual([]);
  });
});
