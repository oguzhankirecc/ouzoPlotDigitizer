import type { PointsPart, SplinePart } from '../core/types';
import { createAppStore } from './store';

const img = { name: 'fig.png', dataUrl: 'data:image/png;base64,AA' };
async function loaded() {
  const s = createAppStore({ decode: async () => ({ width: 1000, height: 800, source: {} as CanvasImageSource }) });
  s.getState().setViewSize(800, 600);
  await s.getState().loadImage(img);
  return s;
}
type S = Awaited<ReturnType<typeof loaded>>;
const TOL = 3;
const parts = (s: S) => s.getState().history.present.series[0]?.parts ?? [];

describe('büyüteç odağı', () => {
  test('ok tuşuyla kaydırılan veri noktası odak olur; fare hareketi odağı siler', async () => {
    const s = await loaded();
    s.getState().setTool('point');
    s.getState().drawClick({ x: 100, y: 100 }, TOL);
    s.getState().nudgeSelection(2, -1);
    expect(s.getState().focus).toEqual({ x: 102, y: 99 });
    s.getState().setCursor({ x: 5, y: 5 });
    expect(s.getState().focus).toBeNull();
  });

  test('kaydırılan kalibrasyon noktası odak olur; araç değişince silinir', async () => {
    const s = await loaded();
    s.getState().placeCalPoint({ x: 50, y: 60 });
    s.getState().nudgeCal(1, 1);
    expect(s.getState().focus).toEqual({ x: 51, y: 61 });
    s.getState().setTool('select');
    expect(s.getState().focus).toBeNull();
  });
});

describe('nokta aracı', () => {
  test('konan nokta yalnız kendini seçer; ok tuşu yalnız onu kaydırır', async () => {
    const s = await loaded();
    s.getState().setTool('point');
    s.getState().drawClick({ x: 100, y: 100 }, TOL);
    s.getState().drawClick({ x: 200, y: 100 }, TOL);
    const P = parts(s)[0] as PointsPart;
    const sid = s.getState().history.present.series[0].id;
    expect(s.getState().selection).toEqual({ parts: [], vertices: [{ seriesId: sid, partId: P.id, kind: 'point', index: 1 }] });
    s.getState().nudgeSelection(0, 5);
    expect((parts(s)[0] as PointsPart).points).toEqual([{ x: 100, y: 100 }, { x: 200, y: 105 }]);
  });

  test('geri alınca çizim kopmaz: sonraki tık aynı parçaya eklenir', async () => {
    const s = await loaded();
    s.getState().setTool('point');
    s.getState().drawClick({ x: 100, y: 100 }, TOL);
    s.getState().drawClick({ x: 200, y: 100 }, TOL);
    s.getState().undo();
    expect((parts(s)[0] as PointsPart).points).toHaveLength(1);
    s.getState().drawClick({ x: 300, y: 100 }, TOL);
    expect(parts(s)).toHaveLength(1);
    expect((parts(s)[0] as PointsPart).points).toEqual([{ x: 100, y: 100 }, { x: 300, y: 100 }]);
  });
});

describe('nokta nokta geri alma', () => {
  test('yarım eğride Ctrl+Z son noktayı siler, Ctrl+Y geri getirir', async () => {
    const s = await loaded();
    s.getState().setTool('spline');
    for (const x of [10, 100, 200]) s.getState().drawClick({ x, y: 50 }, TOL);
    s.getState().undo();
    expect(s.getState().drawing).toEqual({ tool: 'spline', points: [{ x: 10, y: 50 }, { x: 100, y: 50 }] });
    s.getState().redo();
    expect(s.getState().drawing).toEqual({ tool: 'spline', points: [{ x: 10, y: 50 }, { x: 100, y: 50 }, { x: 200, y: 50 }] });
    s.getState().undo();
    s.getState().undo();
    s.getState().undo();
    expect(s.getState().drawing).toBeNull();
    expect(s.getState().history.present.series).toHaveLength(0);
  });

  test('yeni tık yineleme yığınını temizler', async () => {
    const s = await loaded();
    s.getState().setTool('spline');
    for (const x of [10, 100, 200]) s.getState().drawClick({ x, y: 50 }, TOL);
    s.getState().undo();
    s.getState().drawClick({ x: 300, y: 80 }, TOL);
    s.getState().redo();
    expect(s.getState().drawing).toEqual({ tool: 'spline', points: [{ x: 10, y: 50 }, { x: 100, y: 50 }, { x: 300, y: 80 }] });
  });

  test('bitmiş eğri kontrol kontrol geri alınır ve yinelenir', async () => {
    const s = await loaded();
    s.getState().setTool('spline');
    for (const x of [10, 100, 200, 300]) s.getState().drawClick({ x, y: 50 + x / 10 }, TOL);
    s.getState().finishDrawing();
    const controls = () => (parts(s)[0] as SplinePart | undefined)?.controls.length ?? 0;
    expect(controls()).toBe(4);
    s.getState().undo();
    expect(controls()).toBe(3);
    s.getState().undo();
    expect(controls()).toBe(2);
    s.getState().undo();
    expect(s.getState().history.present.series).toHaveLength(0);
    s.getState().redo();
    s.getState().redo();
    s.getState().redo();
    expect(controls()).toBe(4);
    expect(s.getState().history.future).toHaveLength(0);
  });
});
