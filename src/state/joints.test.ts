import type { Project, SplinePart } from '../core/types';
import { createAppStore } from './store';

const decode = async () => ({ width: 1000, height: 800, source: {} as CanvasImageSource });
const img = { name: 'f.png', dataUrl: 'data:image/png;base64,AA' };

async function setup() {
  const s = createAppStore({ decode });
  s.getState().setViewSize(1000, 800);
  await s.getState().loadImage(img);
  return s;
}
const P = (s: ReturnType<typeof createAppStore>): Project => s.getState().history.present;
const ser = (s: ReturnType<typeof createAppStore>) => P(s).series[0];

/** Two lines: L1 (0,0)→(100,0), L2 (105,0)→(200,50). Active tool: select. */
async function twoLines() {
  const s = await setup();
  const g = s.getState();
  g.setTool('line');
  g.drawClick({ x: 0, y: 0 }, 1); g.drawClick({ x: 100, y: 0 }, 1);
  g.drawClick({ x: 105, y: 0 }, 1); g.drawClick({ x: 200, y: 50 }, 1);
  g.setTool('select');
  return s;
}
const key = (s: ReturnType<typeof createAppStore>, i: number) => ({ seriesId: ser(s).id, partId: ser(s).parts[i].id });
const endRef = (s: ReturnType<typeof createAppStore>, i: number, index: 0 | 1) =>
  ({ ...key(s, i), kind: 'end' as const, index });

function dragEnd(s: ReturnType<typeof createAppStore>, i: number, index: 0 | 1, to: { x: number; y: number }, tol = 8) {
  const g = s.getState();
  g.select({ parts: [], vertices: [endRef(s, i, index)] }, 'replace');
  g.beginMove();
  const from = i === 0 ? (index === 0 ? { x: 0, y: 0 } : { x: 100, y: 0 }) : (index === 0 ? { x: 105, y: 0 } : { x: 200, y: 50 });
  g.previewMove({ x: to.x - from.x, y: to.y - from.y });
  g.endMove(tol);
}

test('uç, eklemsiz uca yakın bırakılınca eklem kurulur; tek geri alma hepsini döndürür', async () => {
  const s = await twoLines();
  const before = s.getState().history.past.length;
  dragEnd(s, 1, 0, { x: 102, y: 0 });
  expect(ser(s).joints).toEqual([{ a: [ser(s).parts[0].id, 'end'], b: [ser(s).parts[1].id, 'start'], kind: 'corner' }]);
  expect((ser(s).parts[1] as { ends: { x: number }[] }).ends[0]).toEqual({ x: 100, y: 0 });
  expect(s.getState().history.past.length).toBe(before + 1);
  s.getState().undo();
  expect(ser(s).joints).toHaveLength(0);
  expect((ser(s).parts[1] as { ends: { x: number }[] }).ends[0]).toEqual({ x: 105, y: 0 });
});

test('uzak bırakma eklem kurmaz; yalnız taşır', async () => {
  const s = await twoLines();
  dragEnd(s, 1, 0, { x: 150, y: 20 });
  expect(ser(s).joints).toHaveLength(0);
  expect((ser(s).parts[1] as { ends: { x: number }[] }).ends[0]).toEqual({ x: 150, y: 20 });
});

test('kendi parçasının öbür ucuna bırakma eklem kurmaz, hata yok, tek adım', async () => {
  const s = await twoLines();
  const before = s.getState().history.past.length;
  dragEnd(s, 1, 0, { x: 199, y: 50 });
  expect(ser(s).joints).toHaveLength(0);
  expect(s.getState().error).toBeNull();
  expect(s.getState().history.past.length).toBe(before + 1);
});

test('zaten eklemli uca bırakma ve çoklu taşıma eklem kurmaz', async () => {
  const s = await twoLines();
  dragEnd(s, 1, 0, { x: 101, y: 0 });
  expect(ser(s).joints).toHaveLength(1);
  const g = s.getState();
  g.setTool('line');
  g.drawClick({ x: 300, y: 300 }, 1); g.drawClick({ x: 400, y: 300 }, 1);
  g.setTool('select');
  g.select({ parts: [], vertices: [endRef(s, 2, 0)] }, 'replace');
  g.beginMove(); g.previewMove({ x: -199, y: -300 }); g.endMove(8);   // → (101, 0): eklemli uca yakın
  expect(ser(s).joints).toHaveLength(1);
  // çoklu: iki öğe seçiliyken
  g.select({ parts: [], vertices: [endRef(s, 2, 1), endRef(s, 0, 0)] }, 'replace');
  g.beginMove(); g.previewMove({ x: 0, y: 0 }); g.endMove(8);
  expect(ser(s).joints).toHaveLength(1);
});

test('splitJointAt ayırır; ikinci çağrı değişmez', async () => {
  const s = await twoLines();
  dragEnd(s, 1, 0, { x: 101, y: 0 });
  s.getState().splitJointAt(key(s, 0), 'end');
  expect(ser(s).joints).toHaveLength(0);
  const h = s.getState().history;
  s.getState().splitJointAt(key(s, 0), 'end');
  expect(s.getState().history).toBe(h);
});

test('setJointKindAt: doğru+doğru teğet olamaz → değişmez ve error', async () => {
  const s = await twoLines();
  dragEnd(s, 1, 0, { x: 101, y: 0 });
  const h = s.getState().history;
  s.getState().setJointKindAt(key(s, 0), 'end', 'tangent');
  expect(s.getState().history).toBe(h);
  expect(s.getState().error).toBe('error.jointNotAllowed');
});

test('setJointKindAt: doğru+eğri teğet olur', async () => {
  const s = await twoLines();
  const g = s.getState();
  g.setTool('spline');
  g.drawClick({ x: 100, y: 200 }, 1); g.drawClick({ x: 150, y: 220 }, 1); g.drawClick({ x: 200, y: 200 }, 1);
  g.finishDrawing(); g.setTool('select');
  g.select({ parts: [], vertices: [{ ...key(s, 2), kind: 'control', index: 0 }] }, 'replace');
  g.beginMove(); g.previewMove({ x: 0, y: -199 }); g.endMove(8);   // (100,1): L1'in bitiş ucuna
  expect(ser(s).joints).toHaveLength(1);
  s.getState().setJointKindAt(key(s, 0), 'end', 'tangent');
  expect(ser(s).joints[0].kind).toBe('tangent');
  expect(s.getState().error).toBeNull();
});

test('insertControlAt: gövdeye yakın noktaya kontrol ekler ve seçer; ikinci çağrı değişmez', async () => {
  const s = await setup();
  const g = s.getState();
  g.setTool('spline');
  g.drawClick({ x: 0, y: 0 }, 1); g.drawClick({ x: 100, y: 0 }, 1); g.drawClick({ x: 200, y: 0 }, 1);
  g.finishDrawing(); g.setTool('select');
  const k = key(s, 0);
  g.insertControlAt(k, { x: 150, y: 2 });
  expect((ser(s).parts[0] as SplinePart).controls).toHaveLength(4);
  expect(s.getState().selection.vertices).toHaveLength(1);
  expect(s.getState().selection.parts).toHaveLength(0);
  const h = s.getState().history;
  s.getState().insertControlAt(k, (ser(s).parts[0] as SplinePart).controls[2]);
  expect(s.getState().history).toBe(h);
});
