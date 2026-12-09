import type { SplinePart, Vec2 } from '../core/types';
import { createAppStore } from './store';

const img = { name: 'fig.png', dataUrl: 'data:image/png;base64,AA' };
async function loaded() {
  const s = createAppStore({ decode: async () => ({ width: 1000, height: 800, source: {} as CanvasImageSource }) });
  s.getState().setViewSize(800, 600);
  await s.getState().loadImage(img);
  s.getState().setTool('freehand');
  return s;
}
type S = Awaited<ReturnType<typeof loaded>>;
const series = (s: S) => s.getState().history.present.series;
const spline = (s: S, i = 0) => series(s)[0].parts[i] as SplinePart;

const sCurve = (n = 80): Vec2[] => Array.from({ length: n }, (_, i) => ({ x: 100 + i * 8, y: 400 + Math.sin(i / 8) * 120 }));
function stroke(s: S, pts: Vec2[], minLength = 5, minStep = 2) {
  const g = s.getState();
  g.beginStroke(pts[0]);
  for (const p of pts.slice(1)) g.extendStroke(p, minStep);
  g.endStroke(minLength);
}

test('düz iz tek eğri parçası olur: 2 kontrol, N=20, seçili, tek geçmiş girdisi', async () => {
  const s = await loaded();
  stroke(s, Array.from({ length: 40 }, (_, i) => ({ x: 100 + i * 10, y: 300 })));
  expect(series(s)[0].parts).toHaveLength(1);
  expect(spline(s)).toMatchObject({ type: 'spline', n: 20 });
  expect(spline(s).controls).toHaveLength(2);
  expect(s.getState().selection.parts).toEqual([{ seriesId: series(s)[0].id, partId: spline(s).id }]);
  expect(s.getState().drawing).toBeNull();
  expect(s.getState().history.past).toHaveLength(1);
});

test('yumuşatma kontrol sayısını belirler: 75 → ≤12, 0 → daha çok ve ≤40', async () => {
  const a = await loaded();
  stroke(a, sCurve());
  expect(spline(a).controls.length).toBeLessThanOrEqual(12);
  const b = await loaded();
  b.getState().setSmoothing(0);
  stroke(b, sCurve());
  expect(spline(b).controls.length).toBeGreaterThan(spline(a).controls.length);
  expect(spline(b).controls.length).toBeLessThanOrEqual(40);
});

test('tık ve çok kısa iz parça oluşturmaz; seri açılmaz; geçmiş aynı', async () => {
  const s = await loaded();
  const h = s.getState().history;
  stroke(s, [{ x: 50, y: 50 }]);
  stroke(s, [{ x: 50, y: 50 }, { x: 53, y: 50 }]);
  expect(series(s)).toHaveLength(0);
  expect(s.getState().history).toBe(h);
  expect(s.getState().drawing).toBeNull();
});

test('hep aynı noktadan oluşan iz hata vermez, parça oluşturmaz', async () => {
  const s = await loaded();
  const g = s.getState();
  g.beginStroke({ x: 10, y: 10 });
  g.endStroke(0);
  expect(series(s)).toHaveLength(0);
  expect(s.getState().error).toBeNull();
});

test('kilitli ve gizli etkin seri çizdirmez; serisizde seri + parça tek adımda', async () => {
  const s = await loaded();
  s.getState().addSeries();
  const id = series(s)[0].id;
  s.getState().setSeriesLocked(id, true);
  stroke(s, sCurve());
  expect(s.getState().error).toBe('error.seriesLocked');
  expect(series(s)[0].parts).toHaveLength(0);
  s.getState().clearError();
  s.getState().setSeriesLocked(id, false);
  s.getState().setSeriesProps(id, { visible: false });
  stroke(s, sCurve());
  expect(s.getState().error).toBe('error.seriesHidden');
  expect(series(s)[0].parts).toHaveLength(0);

  const t = await loaded();
  stroke(t, sCurve());
  expect(series(t)).toHaveLength(1);
  t.getState().undo();
  expect(series(t)).toHaveLength(0);
});

test('çizim sürerken undo çizimi iptal eder; araç değişimi de; serbest dışı araçta başlamaz', async () => {
  const s = await loaded();
  const h = s.getState().history;
  s.getState().beginStroke({ x: 10, y: 10 });
  s.getState().extendStroke({ x: 50, y: 50 }, 2);
  expect(s.getState().drawing).toMatchObject({ tool: 'freehand' });
  s.getState().undo();
  expect(s.getState().drawing).toBeNull();
  expect(s.getState().history).toBe(h);
  s.getState().beginStroke({ x: 10, y: 10 });
  s.getState().setTool('select');
  expect(s.getState().drawing).toBeNull();
  s.getState().beginStroke({ x: 10, y: 10 });
  expect(s.getState().drawing).toBeNull();
});

test('extendStroke minStep içindeki noktayı eklemez', async () => {
  const s = await loaded();
  s.getState().beginStroke({ x: 0, y: 0 });
  s.getState().extendStroke({ x: 1, y: 0 }, 2);
  s.getState().extendStroke({ x: 3, y: 0 }, 2);
  expect((s.getState().drawing as { points: Vec2[] }).points).toHaveLength(2);
});

test('kaydırıcı son çizimi yeniden uydurur, geçmiş girdisi eklemez; tek undo hepsini geri alır', async () => {
  const s = await loaded();
  stroke(s, sCurve());
  const before = spline(s).controls.length;
  const past = s.getState().history.past.length;
  s.getState().setSmoothing(100);
  expect(spline(s).controls.length).toBeLessThan(before);
  s.getState().setSmoothing(0);
  s.getState().setSmoothing(50);
  expect(s.getState().history.past).toHaveLength(past);
  s.getState().undo();
  expect(series(s)).toHaveLength(0);
});

test('çizimden sonra N değişirse kaydırıcı parçaya dokunmaz', async () => {
  const s = await loaded();
  stroke(s, sCurve());
  const key = { seriesId: series(s)[0].id, partId: spline(s).id };
  s.getState().setPartN(key, 30);
  const controls = spline(s).controls;
  s.getState().setSmoothing(100);
  expect(spline(s).controls).toEqual(controls);
  expect(s.getState().smoothing).toBe(100);
});

test('undo/redo sonrası bağ kopar', async () => {
  const s = await loaded();
  stroke(s, sCurve());
  s.getState().undo();
  s.getState().redo();
  const controls = spline(s).controls;
  s.getState().setSmoothing(100);
  expect(spline(s).controls).toEqual(controls);
});

test('setSmoothing: yuvarlar, sınırlar, NaN yok sayılır', async () => {
  const s = await loaded();
  expect(s.getState().smoothing).toBe(75);
  s.getState().setSmoothing(999);
  expect(s.getState().smoothing).toBe(100);
  s.getState().setSmoothing(-4);
  expect(s.getState().smoothing).toBe(0);
  s.getState().setSmoothing(33.6);
  expect(s.getState().smoothing).toBe(34);
  s.getState().setSmoothing(NaN);
  expect(s.getState().smoothing).toBe(34);
});

test('ikinci çizim ikinci parçayı ekler ve onu seçer; kaydırıcı yalnız ikinciyi uydurur', async () => {
  const s = await loaded();
  stroke(s, sCurve());
  const first = spline(s).controls;
  stroke(s, sCurve().map(p => ({ x: p.x, y: p.y + 100 })));
  expect(series(s)[0].parts).toHaveLength(2);
  expect(s.getState().selection.parts[0].partId).toBe(spline(s, 1).id);
  s.getState().setSmoothing(100);
  expect(spline(s, 0).controls).toEqual(first);
  expect(spline(s, 1).controls.length).toBeLessThan(first.length);
});
