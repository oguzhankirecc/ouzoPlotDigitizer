import { hugLine } from './hug';
import { splineToPolyline } from './spline';
import type { Vec2 } from './types';

/** A sine line y = 300 + 80·sin(x/50); snapping drops a point vertically onto it within 15 px. */
const lineY = (x: number) => 300 + 80 * Math.sin(x / 50);
const snap = (p: Vec2): Vec2 | null => (Math.abs(p.y - lineY(p.x)) <= 15 ? { x: p.x, y: lineY(p.x) } : null);
const worst = (controls: Vec2[]) => Math.max(...splineToPolyline(controls).map(q => Math.abs(q.y - lineY(q.x))));

test('kontroller çizgiye oturur, aralar 1 px içine iner', () => {
  const rough = [0, 60, 120, 180, 240, 300, 360, 400].map(x => ({ x, y: lineY(x) + 4 }));
  expect(worst(rough)).toBeGreaterThan(4);
  const c = hugLine(rough, snap);
  expect(c.length).toBeGreaterThan(rough.length);
  expect(worst(c)).toBeLessThan(1.5);
  expect(c[0]).toEqual({ x: 0, y: lineY(0) });
  expect(c[c.length - 1]).toEqual({ x: 400, y: lineY(400) });
});

test('çizgi yoksa değişmez; kontrol sınırı aşılmaz', () => {
  const pts = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
  expect(hugLine(pts, () => null)).toEqual(pts);
  const rough = [0, 200, 400].map(x => ({ x, y: lineY(x) }));
  expect(hugLine(rough, snap, { maxControls: 5 }).length).toBeLessThanOrEqual(5);
});
