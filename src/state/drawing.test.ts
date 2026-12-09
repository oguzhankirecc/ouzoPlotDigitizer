import type { LinePart, PointRef, PointsPart, SplinePart } from '../core/types';
import { createAppStore, PALETTE } from './store';

const img = { name: 'fig.png', dataUrl: 'data:image/png;base64,AA' };
async function loaded() {
  const s = createAppStore({ decode: async () => ({ width: 1000, height: 800, source: {} as CanvasImageSource }) });
  s.getState().setViewSize(800, 600);
  await s.getState().loadImage(img);
  return s;
}
const TOL = 3;
const series = (s: Awaited<ReturnType<typeof loaded>>) => s.getState().history.present.series;
const part = <T,>(s: Awaited<ReturnType<typeof loaded>>, i = 0) => series(s)[0].parts[i] as T;

test('doğru: iki tık doğru oluşturur ve seçer; seri yoksa "Seri 1" oluşur', async () => {
  const s = await loaded();
  s.getState().setTool('line');
  s.getState().drawClick({ x: 10, y: 10 }, TOL);
  expect(series(s)).toHaveLength(0);
  expect(s.getState().drawing).toEqual({ tool: 'line', points: [{ x: 10, y: 10 }] });
  s.getState().drawClick({ x: 110, y: 10 }, TOL);
  expect(series(s)).toHaveLength(1);
  expect(series(s)[0]).toMatchObject({ name: 'Seri 1', color: PALETTE[0] });
  expect(s.getState().activeSeriesId).toBe(series(s)[0].id);
  const L = part<LinePart>(s);
  expect(L).toMatchObject({ type: 'line', ends: [{ x: 10, y: 10 }, { x: 110, y: 10 }], n: 10 });
  expect(s.getState().selection).toEqual({ parts: [{ seriesId: series(s)[0].id, partId: L.id }], vertices: [] });
  expect(s.getState().drawing).toBeNull();
  expect(s.getState().history.past).toHaveLength(1);
});

test('kısa doğru oluşmaz', async () => {
  const s = await loaded();
  s.getState().setTool('line');
  s.getState().drawClick({ x: 10, y: 10 }, TOL);
  s.getState().drawClick({ x: 12, y: 11 }, TOL);
  expect(series(s)).toHaveLength(0);
  expect(s.getState().drawing).not.toBeNull();
});

test('eğri: tıklar kontrol ekler; son noktaya tık bitirir; çift tık yinelenen nokta eklemez', async () => {
  const s = await loaded();
  s.getState().setTool('spline');
  for (const p of [{ x: 0, y: 0 }, { x: 50, y: 40 }, { x: 100, y: 0 }]) s.getState().drawClick(p, TOL);
  expect(series(s)).toHaveLength(0);
  s.getState().drawClick({ x: 101, y: 1 }, TOL);
  const S = part<SplinePart>(s);
  expect(S.controls).toEqual([{ x: 0, y: 0 }, { x: 50, y: 40 }, { x: 100, y: 0 }]);
  expect(S.n).toBe(20);
  expect(s.getState().history.past).toHaveLength(2);   // ilk iki kontrol + üçüncü kontrol (nokta nokta geri alma)
  expect(s.getState().drawing).toBeNull();
});

test('eğri tek noktayla bitmez; Esc iptal; proje değişmez', async () => {
  const s = await loaded();
  s.getState().setTool('spline');
  s.getState().drawClick({ x: 0, y: 0 }, TOL);
  s.getState().drawClick({ x: 1, y: 1 }, TOL);
  s.getState().finishDrawing();
  expect(series(s)).toHaveLength(0);
  s.getState().drawClick({ x: 40, y: 0 }, TOL);
  s.getState().cancelDrawing();
  expect(s.getState().drawing).toBeNull();
  expect(series(s)).toHaveLength(0);
});

test('Enter eğriyi bitirir', async () => {
  const s = await loaded();
  s.getState().setTool('spline');
  s.getState().drawClick({ x: 0, y: 0 }, TOL);
  s.getState().drawClick({ x: 40, y: 0 }, TOL);
  s.getState().finishDrawing();
  expect(part<SplinePart>(s).controls).toHaveLength(2);
});

test('nokta aracı aynı parçaya ekler; Esc sonrası yeni parça', async () => {
  const s = await loaded();
  s.getState().setTool('point');
  s.getState().drawClick({ x: 1, y: 1 }, TOL);
  s.getState().drawClick({ x: 20, y: 20 }, TOL);
  expect(series(s)[0].parts).toHaveLength(1);
  expect(part<PointsPart>(s).points).toHaveLength(2);
  expect(s.getState().history.past).toHaveLength(2);
  s.getState().cancelDrawing();
  s.getState().drawClick({ x: 40, y: 40 }, TOL);
  expect(series(s)[0].parts).toHaveLength(2);
});

test('kilitli/gizli etkin seride çizim olmaz', async () => {
  const s = await loaded();
  s.getState().addSeries('A');
  const id = s.getState().activeSeriesId!;
  s.getState().setSeriesLocked(id, true);
  s.getState().setTool('point');
  s.getState().drawClick({ x: 1, y: 1 }, TOL);
  expect(series(s)[0].parts).toHaveLength(0);
  expect(s.getState().error).toBe('error.seriesLocked');
  s.getState().setSeriesLocked(id, false);
  s.getState().setSeriesProps(id, { visible: false });
  s.getState().drawClick({ x: 1, y: 1 }, TOL);
  expect(s.getState().error).toBe('error.seriesHidden');
  expect(series(s)[0].parts).toHaveLength(0);
});

test('addSeries paletten renk alır ve etkin olur', async () => {
  const s = await loaded();
  s.getState().addSeries('A');
  s.getState().addSeries('B');
  expect(series(s).map(x => x.color)).toEqual([PALETTE[0], PALETTE[1]]);
  expect(s.getState().activeSeriesId).toBe(series(s)[1].id);
  s.getState().deleteSeries(series(s)[1].id);
  expect(s.getState().activeSeriesId).toBe(series(s)[0].id);
});

async function withLine() {
  const s = await loaded();
  s.getState().setTool('line');
  s.getState().drawClick({ x: 0, y: 0 }, TOL);
  s.getState().drawClick({ x: 100, y: 0 }, TOL);
  const sid = series(s)[0].id;
  const pid = part<LinePart>(s).id;
  const end = (index: 0 | 1): PointRef => ({ seriesId: sid, partId: pid, kind: 'end', index });
  return { s, sid, pid, end };
}

test('beginMove/previewMove/endMove tek girdi; cancelMove geri döner', async () => {
  const { s, end } = await withLine();
  s.getState().select({ parts: [], vertices: [end(1)] }, 'replace');
  const n = s.getState().history.past.length;
  s.getState().beginMove();
  s.getState().previewMove({ x: 5, y: 0 });
  s.getState().previewMove({ x: 10, y: 5 });
  expect(part<LinePart>(s).ends[1]).toEqual({ x: 110, y: 5 });
  expect(s.getState().history.past).toHaveLength(n);
  s.getState().endMove();
  expect(s.getState().history.past).toHaveLength(n + 1);
  s.getState().beginMove();
  s.getState().previewMove({ x: 50, y: 50 });
  s.getState().cancelMove();
  expect(part<LinePart>(s).ends[1]).toEqual({ x: 110, y: 5 });
  expect(s.getState().history.past).toHaveLength(n + 1);
});

test('ok tuşu birleştirilir; araya başka işlem girince yeni girdi', async () => {
  const { s, end } = await withLine();
  s.getState().select({ parts: [], vertices: [end(0)] }, 'replace');
  const n = s.getState().history.past.length;
  s.getState().nudgeSelection(1, 0);
  s.getState().nudgeSelection(1, 0);
  s.getState().nudgeSelection(0, 2);
  expect(part<LinePart>(s).ends[0]).toEqual({ x: 2, y: 2 });
  expect(s.getState().history.past).toHaveLength(n + 1);
  s.getState().stepN(1);
  s.getState().nudgeSelection(1, 0);
  expect(s.getState().history.past).toHaveLength(n + 3);
  s.getState().undo();
  expect(part<LinePart>(s).ends[0]).toEqual({ x: 2, y: 2 });
});

test('parça seçiliyken nudge tüm tepe noktalarını kaydırır', async () => {
  const { s } = await withLine();
  s.getState().nudgeSelection(0, 3);
  expect(part<LinePart>(s).ends).toEqual([{ x: 0, y: 3 }, { x: 100, y: 3 }]);
});

test('deleteSelection tek girdi', async () => {
  const s = await loaded();
  s.getState().setTool('spline');
  for (const p of [{ x: 0, y: 0 }, { x: 50, y: 40 }, { x: 100, y: 0 }]) s.getState().drawClick(p, TOL);
  s.getState().finishDrawing();
  const sid = series(s)[0].id, pid = part<SplinePart>(s).id;
  s.getState().select({ parts: [], vertices: [{ seriesId: sid, partId: pid, kind: 'control', index: 1 }] }, 'replace');
  const n = s.getState().history.past.length;
  s.getState().deleteSelection();
  expect(part<SplinePart>(s).controls).toHaveLength(2);
  expect(s.getState().history.past).toHaveLength(n + 1);
  expect(s.getState().selection).toEqual({ parts: [], vertices: [] });
  s.getState().select({ parts: [{ seriesId: sid, partId: pid }], vertices: [] }, 'replace');
  s.getState().deleteSelection();
  expect(series(s)[0].parts).toHaveLength(0);
});

test('setPartN sınırlar', async () => {
  const { s, sid, pid } = await withLine();
  const key = { seriesId: sid, partId: pid };
  s.getState().setPartN(key, 1);
  expect(part<LinePart>(s).n).toBe(2);
  s.getState().setPartN(key, 100000);
  expect(part<LinePart>(s).n).toBe(1000);
  s.getState().setPartN(key, 12.5);
  s.getState().setPartN(key, Number.NaN);
  expect(part<LinePart>(s).n).toBe(1000);
  s.getState().stepN(1);
  expect(part<LinePart>(s).n).toBe(1000);
  s.getState().stepN(-1);
  expect(part<LinePart>(s).n).toBe(999);
});

test('geri al çizimi iptal eder ve seçimi budar', async () => {
  const { s } = await withLine();
  s.getState().setTool('spline');
  s.getState().drawClick({ x: 5, y: 5 }, TOL);
  s.getState().undo();
  expect(s.getState().drawing).toBeNull();
  expect(series(s)[0].parts).toHaveLength(1);   // yarım çizim varken geri al yalnız onu iptal eder
  s.getState().undo();
  expect(series(s)).toHaveLength(0);            // otomatik seri, ilk parçayla aynı adımda geri alınır
  expect(s.getState().activeSeriesId).toBeNull();
  expect(s.getState().selection).toEqual({ parts: [], vertices: [] });
  s.getState().redo();
  expect(series(s)[0].parts).toHaveLength(1);
});

test('kilitli veya gizli serinin öğeleri seçime girmez ve kilitlenince seçimden düşer', async () => {
  const { s, sid, pid } = await withLine();
  expect(s.getState().selection.parts).toHaveLength(1);
  s.getState().setSeriesLocked(sid, true);
  expect(s.getState().selection.parts).toHaveLength(0);
  s.getState().select({ parts: [{ seriesId: sid, partId: pid }], vertices: [] }, 'replace');
  expect(s.getState().selection.parts).toHaveLength(0);
  s.getState().setSeriesLocked(sid, false);
  s.getState().setSeriesProps(sid, { visible: false });
  s.getState().select({ parts: [{ seriesId: sid, partId: pid }], vertices: [] }, 'replace');
  expect(s.getState().selection.parts).toHaveLength(0);
});

test('select toggle ve add', async () => {
  const { s, end } = await withLine();
  s.getState().select({ parts: [], vertices: [end(0)] }, 'replace');
  s.getState().select({ parts: [], vertices: [end(1)] }, 'add');
  expect(s.getState().selection.vertices).toHaveLength(2);
  s.getState().select({ parts: [], vertices: [end(0)] }, 'toggle');
  expect(s.getState().selection.vertices).toEqual([end(1)]);
});


test('renk sürüklemesi tek geri alma adımıdır', async () => {
  const { s, sid } = await withLine();
  const before = series(s)[0].color;
  const steps = s.getState().history.past.length;
  s.getState().setSeriesProps(sid, { color: '#111111' });
  s.getState().setSeriesProps(sid, { color: '#222222' });
  s.getState().setSeriesProps(sid, { color: '#333333' });
  expect(s.getState().history.past).toHaveLength(steps + 1);
  s.getState().undo();
  expect(series(s)[0].color).toBe(before);
});

test('nokta aracında aynı yere ikinci tık nokta eklemez', async () => {
  const s = await loaded();
  s.getState().setTool('point');
  s.getState().drawClick({ x: 10, y: 10 }, TOL);
  s.getState().drawClick({ x: 11, y: 10 }, TOL);
  expect(part<PointsPart>(s).points).toHaveLength(1);
  s.getState().drawClick({ x: 30, y: 10 }, TOL);
  expect(part<PointsPart>(s).points).toHaveLength(2);
});
