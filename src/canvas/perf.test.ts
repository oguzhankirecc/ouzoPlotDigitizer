import { createProject, createSeries, pointsOf, splineOf } from '../core/model';
import type { Project } from '../core/types';
import { drawScene } from './renderer';

/** 20 series, each with five N=200 curves of 20 controls and 500 points. */
function big(): Project {
  const series = Array.from({ length: 20 }, (_, k) => ({
    ...createSeries(`S${k}`, '#123456'),
    parts: [
      ...Array.from({ length: 5 }, (_, m) => splineOf(Array.from({ length: 20 }, (_, i) => ({ x: i * 50, y: 100 + k * 30 + m * 5 + Math.sin(i) * 20 })), 200)),
      pointsOf(Array.from({ length: 500 }, (_, i) => ({ x: i * 2, y: 300 + k }))),
    ],
  }));
  return { ...createProject(), series };
}

test('PERF: büyük projede bir kare ≤ 16 ms (önbellekli)', () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: () => noop, set: () => true }) as unknown as CanvasRenderingContext2D;
  const scene = {
    width: 1200, height: 800, dpr: 1, viewport: { scale: 1, offsetX: 0, offsetY: 0 },
    image: { width: 1000, height: 800, source: {} as CanvasImageSource }, project: big(), selection: { parts: [], vertices: [] },
  };
  drawScene(ctx, scene);
  const t0 = performance.now();
  for (let i = 0; i < 20; i++) drawScene(ctx, scene);
  const ms = (performance.now() - t0) / 20;
  expect(ms).toBeLessThanOrEqual(16);
});
