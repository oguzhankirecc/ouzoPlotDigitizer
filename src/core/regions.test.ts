import { blank, curve, drawPolyline } from '../test/raster';
import type { Rgb } from './color';
import { extract, regionMask } from './extract';
import type { Region } from './types';

const sum = (m: Uint8Array) => m.reduce((a, b) => a + b, 0);

test('alan yoksa tüm görsel; dikdörtgen ve fırçanın birleşimi; görsel dışı boş', () => {
  expect(regionMask([], 20, 10)).toEqual({ inside: null, bounds: { x: 0, y: 0, width: 20, height: 10 } });
  const r: Region[] = [{ type: 'rect', x: 0, y: 0, width: 4, height: 3 }, { type: 'rect', x: 2, y: 1, width: 4, height: 3 }];
  const a = regionMask(r, 20, 10);
  expect(sum(a.inside!)).toBe(12 + 12 - 4);
  expect(a.bounds).toEqual({ x: 0, y: 0, width: 6, height: 4 });
  const b = regionMask([{ type: 'brush', radius: 2, points: [{ x: 10, y: 5 }] }], 20, 10);
  expect(b.inside![5 * 20 + 10]).toBe(1);
  expect(b.inside![5 * 20 + 13]).toBe(0);
  expect(sum(b.inside!)).toBeGreaterThanOrEqual(12);
  const c = regionMask([{ type: 'brush', radius: 1, points: [{ x: 2, y: 5 }, { x: 17, y: 5 }] }], 20, 10);
  for (let i = 2; i < 17; i++) expect(c.inside![5 * 20 + i]).toBe(1);
  expect(regionMask([{ type: 'rect', x: 50, y: 50, width: 5, height: 5 }], 20, 10).bounds).toBeNull();
});

test('çıkarma yalnız alanların birleşiminde arar: iki dikdörtgen + bir fırça', () => {
  const RED: Rgb = [214, 51, 108];
  const img = blank(400, 300);
  // Üç ayrı yatay çizgi; aralarda gürültü yok, alanlar çizgilerin yalnız ikisini kapsar.
  const top = curve(() => 50, 20, 380), mid = curve(() => 150, 20, 380), low = curve(() => 250, 20, 380);
  for (const l of [top, mid, low]) drawPolyline(img, l, 2, RED);
  const opts = (areas: Region[]) => ({ color: RED, tolerance: 25, areas, mode: 'curve' as const, n: 20 });
  expect(extract(img, opts([])).parts).toHaveLength(3);
  const areas: Region[] = [
    { type: 'rect', x: 10, y: 30, width: 180, height: 40 },
    { type: 'rect', x: 200, y: 30, width: 190, height: 40 },
    { type: 'brush', radius: 8, points: [{ x: 15, y: 250 }, { x: 385, y: 250 }] },
  ];
  const r = extract(img, opts(areas));
  const ys = r.parts.map(p => Math.round(p.reduce((a, q) => a + q.y, 0) / p.length)).sort((a, b) => a - b);
  expect(ys.every(y => Math.abs(y - 50) < 2 || Math.abs(y - 250) < 2)).toBe(true);
  expect(ys.some(y => Math.abs(y - 250) < 2)).toBe(true);
  expect(ys.some(y => Math.abs(y - 50) < 2)).toBe(true);
});
