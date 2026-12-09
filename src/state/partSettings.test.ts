import { parseProject, serializeProject } from '../core/projectFile';
import type { LinePart, Project } from '../core/types';
import { createAppStore } from './store';

const decode = async () => ({ width: 1000, height: 800, source: {} as CanvasImageSource });
type S = ReturnType<typeof createAppStore>;
const P = (s: S): Project => s.getState().history.present;
const ser = (s: S) => P(s).series[0];
const key = (s: S, i: number) => ({ seriesId: ser(s).id, partId: ser(s).parts[i].id });

async function setup(): Promise<S> {
  const s = createAppStore({ decode });
  s.getState().setViewSize(1000, 800);
  await s.getState().loadImage({ name: 'f.png', dataUrl: 'data:image/png;base64,AA' });
  const g = s.getState();
  g.setTool('line');
  g.drawClick({ x: 0, y: 0 }, 1); g.drawClick({ x: 100, y: 0 }, 1);
  g.drawClick({ x: 0, y: 50 }, 1); g.drawClick({ x: 100, y: 50 }, 1);
  g.setTool('select');
  return s;
}
const roundTrips = (s: S) => expect(() => parseProject(serializeProject(P(s)))).not.toThrow();

test('setPartDetached: aç, onay reddedilirse kalır, onaylanırsa kapanır, tek undo geri getirir', async () => {
  const s = await setup();
  const k = key(s, 0);
  s.getState().setPartDetached(k, true);
  expect((ser(s).parts[0] as LinePart).detached).toHaveLength(10);
  const h = s.getState().history;
  s.getState().setPartDetached(k, false, () => false);
  expect(s.getState().history).toBe(h);
  s.getState().setPartDetached(k, false, () => true);
  expect((ser(s).parts[0] as LinePart).detached).toBeNull();
  s.getState().undo();
  expect((ser(s).parts[0] as LinePart).detached).toHaveLength(10);
});

test('setPartDetached: zaten istenen durumdaysa değişmez; nokta parçasında hiçbir şey olmaz', async () => {
  const s = await setup();
  const h = s.getState().history;
  s.getState().setPartDetached(key(s, 0), false);
  expect(s.getState().history).toBe(h);
  const g = s.getState();
  g.setTool('point'); g.drawClick({ x: 300, y: 300 }, 1); g.setTool('select');
  const h2 = s.getState().history;
  s.getState().setPartDetached(key(s, 2), true);
  expect(s.getState().history).toBe(h2);
});

test('setSeriesOrder yazar; kilitli seride yazmaz', async () => {
  const s = await setup();
  s.getState().setSeriesOrder(ser(s).id, 'path');
  expect(ser(s).order).toBe('path');
  s.getState().setSeriesLocked(ser(s).id, true);
  s.getState().setSeriesOrder(ser(s).id, 'x');
  expect(ser(s).order).toBe('path');
});

test('reverseParts: iki parça tek undo ile geri gelir', async () => {
  const s = await setup();
  const before = s.getState().history.past.length;
  s.getState().reverseParts([key(s, 0), key(s, 1)]);
  expect((ser(s).parts[0] as LinePart).ends[0]).toEqual({ x: 100, y: 0 });
  expect((ser(s).parts[1] as LinePart).ends[0]).toEqual({ x: 100, y: 50 });
  expect(s.getState().history.past.length).toBe(before + 1);
  s.getState().undo();
  expect((ser(s).parts[0] as LinePart).ends[0]).toEqual({ x: 0, y: 0 });
});

const v = (s: S): { seriesId: string; partId: string; kind: 'end'; index: 0 | 1 } => ({ ...key(s, 0), kind: 'end', index: 1 });

test('setVertexData: kalibresiz → piksel', async () => {
  const s = await setup();
  s.getState().setVertexData(v(s), 'x', '12,5');
  expect((ser(s).parts[0] as LinePart).ends[1]).toEqual({ x: 12.5, y: 0 });
  roundTrips(s);
});

test('setVertexData: kalibreli → veri koordinatı; yalnız seçilen alan değişir', async () => {
  const s = await setup();
  const g = s.getState();
  g.setTool('calibrate');
  g.placeCalPoint({ x: 0, y: 0 }); g.placeCalPoint({ x: 100, y: 0 });
  g.placeCalPoint({ x: 0, y: 0 }); g.placeCalPoint({ x: 0, y: 100 });
  for (const [slot, val] of [['x1', '0'], ['x2', '10'], ['y1', '0'], ['y2', '10']] as const) g.setCalValue(slot, val);
  g.commitCal();
  expect(P(s).calibration).not.toBeNull();
  g.setTool('select');
  s.getState().setVertexData(v(s), 'x', '5');
  expect((ser(s).parts[0] as LinePart).ends[1].x).toBeCloseTo(50, 6);
  expect((ser(s).parts[0] as LinePart).ends[1].y).toBeCloseTo(0, 6);
});

test('setVertexData: geçersiz metin proje değiştirmez', async () => {
  const s = await setup();
  const h = s.getState().history;
  for (const bad of ['abc', '', '1e999']) s.getState().setVertexData(v(s), 'x', bad);
  expect(s.getState().history).toBe(h);
  roundTrips(s);
});

test('setVertexData: log eksende değer çevrilemezse değişmez', async () => {
  const s = await setup();
  const g = s.getState();
  g.setTool('calibrate');
  g.placeCalPoint({ x: 0, y: 0 }); g.placeCalPoint({ x: 100, y: 0 });
  g.placeCalPoint({ x: 0, y: 0 }); g.placeCalPoint({ x: 0, y: 100 });
  for (const [slot, val] of [['x1', '1'], ['x2', '100'], ['y1', '0'], ['y2', '10']] as const) g.setCalValue(slot, val);
  g.setCalScale('x', 'log');
  g.setTool('select');
  const h = s.getState().history;
  s.getState().setVertexData(v(s), 'x', '0');
  s.getState().setVertexData(v(s), 'x', '-5');
  expect(s.getState().history).toBe(h);
});
