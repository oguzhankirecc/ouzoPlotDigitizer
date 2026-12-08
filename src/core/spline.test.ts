import { splineToPolyline } from './spline';

const C = [{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 20, y: 0 }, { x: 30, y: 10 }];

test('kontrol noktalarından tam geçer', () => {
  const p = splineToPolyline(C, { samplesPerSegment: 16 });
  expect(p).toHaveLength(49);
  C.forEach((c, i) => expect(p[i * 16]).toEqual(c));
});

test('doğrusal kontrol noktaları → düz çizgi', () => {
  const p = splineToPolyline([{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 20, y: 0 }]);
  p.forEach(q => expect(Math.abs(q.y)).toBeLessThan(1e-9));
});

test('ardışık çift nokta NaN üretmez', () => {
  const p = splineToPolyline([{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 10, y: 10 }, { x: 20, y: 0 }]);
  p.forEach(q => { expect(Number.isFinite(q.x)).toBe(true); expect(Number.isFinite(q.y)).toBe(true); });
});

test('zorlanmış başlangıç teğeti', () => {
  const p = splineToPolyline([{ x: 0, y: 0 }, { x: 10, y: 10 }], { startTangent: { x: 1, y: 0 }, samplesPerSegment: 64 });
  const angle = Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x);
  expect(Math.abs(angle)).toBeLessThan(0.1);
});

test('zorlanmış bitiş teğeti', () => {
  const p = splineToPolyline([{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 20, y: 0 }], { endTangent: { x: 0, y: 1 }, samplesPerSegment: 64 });
  const a = p[p.length - 2], b = p[p.length - 1];
  expect(Math.abs(Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2)).toBeLessThan(0.1);
});

test("x'te geri dönen döngü çizilebilir", () => {
  const loop = [{ x: 0, y: 0 }, { x: 10, y: -5 }, { x: 12, y: 5 }, { x: 0, y: 8 }];
  const p = splineToPolyline(loop);
  expect(Math.min(...p.slice(40).map(q => q.x))).toBeLessThan(5);
});

test('tek kontrol noktası', () => {
  expect(splineToPolyline([{ x: 1, y: 2 }])).toEqual([{ x: 1, y: 2 }]);
});
