import { nearestOnSpline } from './curveQuery';
import { createSeries, lineOf, pointsOf, splineOf } from './model';
import type { Series } from './types';

const series = (): Series => ({
  ...createSeries('A', '#000'), id: 'A',
  parts: [
    { ...splineOf([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }]), id: 'S' },
    { ...lineOf({ x: 0, y: 0 }, { x: 5, y: 5 }), id: 'L' },
    { ...pointsOf([{ x: 1, y: 1 }]), id: 'P' },
  ],
});

test('nokta düştüğü kontrol aralığını ve eğri üzerindeki en yakın noktayı verir', () => {
  const r = nearestOnSpline(series(), 'S', { x: 14, y: 3 })!;
  expect(r.index).toBe(1);
  expect(r.point.x).toBeCloseTo(14, 0);
  expect(r.distance).toBeCloseTo(3, 0);
  expect(nearestOnSpline(series(), 'S', { x: 4, y: -2 })!.index).toBe(0);
});

test('eğri olmayan parça için null', () => {
  expect(nearestOnSpline(series(), 'L', { x: 1, y: 1 })).toBeNull();
  expect(nearestOnSpline(series(), 'P', { x: 1, y: 1 })).toBeNull();
});
