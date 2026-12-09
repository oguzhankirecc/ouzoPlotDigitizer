import { createProject, createSeries, lineOf, pointsOf, splineOf } from '../core/model';
import type { Project } from '../core/types';
import { createFakeContext } from '../test/fakeCanvas';
import { drawBox, drawDrawing, drawJoints, drawSeries } from './seriesView';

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

describe('drawJoints', () => {
  const withJoint = (kind: 'corner' | 'tangent', visible = true): Project => ({
    ...createProject(),
    series: [{
      ...createSeries('A', '#e8590c'), id: 'A', visible,
      parts: [
        { ...lineOf({ x: 0, y: 0 }, { x: 100, y: 0 }), id: 'L' },
        { ...splineOf([{ x: 100, y: 0 }, { x: 150, y: 30 }, { x: 200, y: 0 }]), id: 'S' },
      ],
      joints: [{ a: ['L', 'end'], b: ['S', 'start'], kind }],
    }],
  });
  const radii = (ctx: ReturnType<typeof createFakeContext>) => ctx.calls.filter(c => c[0] === 'arc').map(c => c[3]);

  test('sivri eklem tek halka r=6, teğet eklem iki halka r=6 ve r=9', () => {
    const a = createFakeContext();
    drawJoints(a, withJoint('corner'), v, 1);
    expect(radii(a)).toEqual([6]);
    const b = createFakeContext();
    drawJoints(b, withJoint('tangent'), v, 1);
    expect(radii(b)).toEqual([6, 9]);
  });

  test('gizli seride ve eklemsiz projede çizim yok', () => {
    const a = createFakeContext();
    drawJoints(a, withJoint('corner', false), v, 1);
    drawJoints(a, proj(), v, 1);
    expect(radii(a)).toEqual([]);
  });

  test('bağımsız parçaya değen eklem soluk çizilir', () => {
    const p = withJoint('corner');
    (p.series[0].parts[0] as { detached: unknown }).detached = [{ x: 0, y: 0 }];
    const ctx = createFakeContext();
    drawJoints(ctx, p, v, 1);
    expect(ctx.calls.some(c => c[0] === 'arc')).toBe(true);
    expect(ctx.props.globalAlpha).toBe(1);   // çizimden sonra eski değere döner
  });
});

describe('serbest iz önizlemesi', () => {
  test('iki noktadan fazlada tek polyline, tutamaç yok', () => {
    const ctx = createFakeContext();
    drawDrawing(ctx, { tool: 'freehand', points: [{ x: 0, y: 0 }, { x: 5, y: 5 }, { x: 9, y: 4 }] }, null, '#000', v, 1);
    expect(ctx.calls.filter(c => c[0] === 'lineTo')).toHaveLength(2);
    expect(ctx.calls.filter(c => c[0] === 'strokeRect')).toHaveLength(0);
  });
  test('tek nokta hiçbir şey çizmez', () => {
    const ctx = createFakeContext();
    drawDrawing(ctx, { tool: 'freehand', points: [{ x: 0, y: 0 }] }, null, '#000', v, 1);
    expect(ctx.calls.filter(c => c[0] === 'lineTo' || c[0] === 'stroke')).toHaveLength(0);
  });
});

test('işaretler parça başına tek yol; ekran dışındakiler atlanır', () => {
  const ctx = createFakeContext();
  const p: Project = {
    ...createProject(),
    series: [{ ...createSeries('A', '#000'), id: 'A', parts: [{ ...pointsOf([{ x: 5, y: 5 }, { x: 6, y: 6 }, { x: 5000, y: 5 }, { x: 5, y: -300 }]), id: 'P' }] }],
  };
  drawSeries(ctx, p, v, 1, none, { width: 800, height: 600 });
  expect(count(ctx, 'arc')).toBe(2);
  expect(count(ctx, 'fill')).toBe(1);
});
