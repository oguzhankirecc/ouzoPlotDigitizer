import { createProject, createSeries, lineOf, pointsOf } from '../core/model';
import type { Project } from '../core/types';
import { createFakeContext } from '../test/fakeCanvas';
import { drawBox, drawDrawing, drawSeries } from './seriesView';

const v = { scale: 1, offsetX: 0, offsetY: 0 };
const proj = (visible = true): Project => ({
  ...createProject(),
  series: [{
    ...createSeries('A', '#e8590c'), id: 'A', visible,
    parts: [{ ...lineOf({ x: 0, y: 0 }, { x: 100, y: 0 }, 10), id: 'L' }, { ...pointsOf([{ x: 5, y: 5 }, { x: 6, y: 6 }]), id: 'P' }],
  }],
});
const count = (ctx: ReturnType<typeof createFakeContext>, name: string) => ctx.calls.filter(c => c[0] === name).length;
const none = { parts: [], vertices: [] };

test('gizli seri hiç çizilmez', () => {
  const ctx = createFakeContext();
  drawSeries(ctx, proj(false), v, 1, none);
  expect(count(ctx, 'stroke') + count(ctx, 'arc')).toBe(0);
});

test('örnek noktalar ve nokta parçası daire; seçilmemiş parçada tutamaç yok', () => {
  const ctx = createFakeContext();
  drawSeries(ctx, proj(), v, 1, none);
  expect(count(ctx, 'arc')).toBe(10 + 2);
  expect(count(ctx, 'strokeRect')).toBe(0);
});

test('seçili parçanın tutamaçları; seçili tepe noktası dolu', () => {
  const ctx = createFakeContext();
  drawSeries(ctx, proj(), v, 1, { parts: [{ seriesId: 'A', partId: 'L' }], vertices: [] });
  expect(count(ctx, 'strokeRect')).toBe(2);
  const ctx2 = createFakeContext();
  drawSeries(ctx2, proj(), v, 1, { parts: [], vertices: [{ seriesId: 'A', partId: 'L', kind: 'end', index: 0 }] });
  expect(count(ctx2, 'strokeRect')).toBe(2);
  expect(count(ctx2, 'fillRect')).toBe(2);         // her tutamaç dolgulu (seçili renkli, diğeri beyaz)
});

test('doğru çiziminde imlece lastik çizgi; eğri önizlemesi', () => {
  const ctx = createFakeContext();
  drawDrawing(ctx, { tool: 'line', points: [{ x: 0, y: 0 }] }, { x: 50, y: 50 }, '#000', v, 1);
  expect(count(ctx, 'lineTo')).toBe(1);
  const ctx2 = createFakeContext();
  drawDrawing(ctx2, { tool: 'spline', points: [{ x: 0, y: 0 }, { x: 50, y: 40 }] }, { x: 100, y: 0 }, '#000', v, 1);
  expect(count(ctx2, 'lineTo')).toBeGreaterThan(2);
  const ctx3 = createFakeContext();
  drawDrawing(ctx3, null, { x: 1, y: 1 }, '#000', v, 1);
  expect(ctx3.calls).toHaveLength(0);
});

test('kutu kesikli', () => {
  const ctx = createFakeContext();
  drawBox(ctx, { x: 10, y: 10 }, { x: 0, y: 30 }, 1);
  expect(ctx.calls).toContainEqual(['strokeRect', 0, 10, 10, 20]);
  expect(ctx.calls.some(c => c[0] === 'setLineDash' && (c[1] as number[]).length > 0)).toBe(true);
});
