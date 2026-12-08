import { createTransform, CalibrationError } from './calibration';
import type { AxisCalibration, Calibration, Vec2 } from './types';

const lin = (p1: Vec2, v1: number, p2: Vec2, v2: number): AxisCalibration => ({ p1, v1, p2, v2, scale: 'linear' });
const axisAligned: Calibration = {
  x: lin({ x: 100, y: 500 }, 0, { x: 500, y: 500 }, 10),
  y: lin({ x: 100, y: 500 }, 0, { x: 100, y: 100 }, 100),
};

test('eksen hizalı lineer', () => {
  const t = createTransform(axisAligned);
  const d = t.toData({ x: 300, y: 300 });
  expect(d.x).toBeCloseTo(5, 9); expect(d.y).toBeCloseTo(50, 9);
});

test('log y ekseni', () => {
  const t = createTransform({ ...axisAligned, y: { p1: { x: 100, y: 500 }, v1: 1, p2: { x: 100, y: 100 }, v2: 1000, scale: 'log' } });
  expect(t.toData({ x: 300, y: 300 }).y).toBeCloseTo(31.6227766, 6);
});

test('eğik/dönük eksenler', () => {
  const t = createTransform({ x: lin({ x: 0, y: 0 }, 0, { x: 100, y: 10 }, 10), y: lin({ x: 0, y: 0 }, 0, { x: -10, y: 100 }, 10) });
  const d = t.toData({ x: 47, y: 35 });
  expect(d.x).toBeCloseTo(5, 9); expect(d.y).toBeCloseTo(3, 9);
});

test('toPixel, toData tersidir (eğik + log, ortak olmayan orijin)', () => {
  const cal: Calibration = {
    x: lin({ x: 20, y: 400 }, 0, { x: 420, y: 430 }, 10),
    y: { p1: { x: 30, y: 410 }, v1: 1, p2: { x: 0, y: 20 }, v2: 1000, scale: 'log' },
  };
  const t = createTransform(cal);
  for (const p of [{ x: 50, y: 60 }, { x: 333, y: 222 }, { x: 410, y: 15 }]) {
    const q = t.toPixel(t.toData(p));
    expect(q.x).toBeCloseTo(p.x, 6); expect(q.y).toBeCloseTo(p.y, 6);
  }
});

test('log eksende değer ≤ 0 → CalibrationError', () => {
  expect(() => createTransform({ ...axisAligned, y: { ...axisAligned.y, v1: 0, scale: 'log' } })).toThrow(CalibrationError);
});

test('v1 = v2 → CalibrationError', () => {
  expect(() => createTransform({ ...axisAligned, x: { ...axisAligned.x, v2: 0 } })).toThrow(CalibrationError);
});

test('paralel eksenler → CalibrationError', () => {
  expect(() => createTransform({ ...axisAligned, y: lin({ x: 100, y: 300 }, 0, { x: 500, y: 300 }, 100) })).toThrow(CalibrationError);
});

const codeOf = (cal: Calibration) => {
  try { createTransform(cal); } catch (e) { return e instanceof CalibrationError ? [e.code, e.axis] : ['other', null]; }
  return null;
};

test('hata kodları ve eksen', () => {
  expect(codeOf({ ...axisAligned, x: { ...axisAligned.x, v1: 0, scale: 'log' } })).toEqual(['logNonPositive', 'x']);
  expect(codeOf({ ...axisAligned, y: { ...axisAligned.y, v2: axisAligned.y.v1 } })).toEqual(['sameValue', 'y']);
  expect(codeOf({ ...axisAligned, y: lin({ x: 100, y: 300 }, 0, { x: 500, y: 300 }, 100) })).toEqual(['degenerate', null]);
  expect(codeOf({ ...axisAligned, x: { ...axisAligned.x, v1: Number.NaN } })).toEqual(['notFinite', 'x']);
});
