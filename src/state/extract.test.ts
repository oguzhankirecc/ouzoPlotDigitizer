import { createAppStore } from './store';
import { redLineImage } from '../test/pixels';
import type { RgbaImage } from '../core/color';
import type { SplinePart } from '../core/types';

async function setup(readPixels: () => RgbaImage | null = () => redLineImage()) {
  const s = createAppStore({ decode: async () => ({ width: 200, height: 200, source: {} as CanvasImageSource }), readPixels });
  s.getState().setViewSize(800, 600);
  await s.getState().loadImage({ name: 'a.png', dataUrl: 'data:,' });
  return s;
}
async function picked() {
  const s = await setup();
  s.getState().setTool('auto');
  s.getState().pickColor({ x: 50, y: 100 });
  return s;
}
const series = (s: Awaited<ReturnType<typeof setup>>) => s.getState().history.present.series[0];

test('auto aracı seçilebilir', async () => {
  const s = await setup();
  s.getState().setTool('auto');
  expect(s.getState().tool).toBe('auto');
});

test('addRectArea iki köşeden kırpılmış dikdörtgen ekler, tek geçmiş girdisi; küçük alan yok sayılır', async () => {
  const s = await picked();
  const n = s.getState().history.past.length;
  s.getState().addRectArea({ x: 150, y: 250 }, { x: -20, y: 30 });
  expect(series(s).detect?.areas).toEqual([{ type: 'rect', x: 0, y: 30, width: 150, height: 170 }]);
  expect(s.getState().history.past).toHaveLength(n + 1);
  s.getState().addRectArea({ x: 10, y: 10 }, { x: 12, y: 40 });
  expect(series(s).detect?.areas).toHaveLength(1);
});

test('birden çok alan: dikdörtgenler ve fırça birlikte; sonuncuyu sil, tümünü temizle', async () => {
  const s = await picked();
  s.getState().addRectArea({ x: 0, y: 0 }, { x: 40, y: 40 });
  s.getState().addRectArea({ x: 100, y: 100 }, { x: 150, y: 150 });
  s.getState().addBrushArea([{ x: 60, y: 60 }, { x: 80, y: 70 }], 6);
  expect(series(s).detect?.areas?.map(a => a.type)).toEqual(['rect', 'rect', 'brush']);
  s.getState().undo();
  expect(series(s).detect?.areas).toHaveLength(2);
  s.getState().redo();
  s.getState().removeLastArea();
  expect(series(s).detect?.areas?.map(a => a.type)).toEqual(['rect', 'rect']);
  s.getState().clearAreas();
  expect(series(s).detect?.areas).toBeUndefined();
});

test('renk yokken alan ve çıkarma uyarı verir', async () => {
  const s = await setup();
  s.getState().addRectArea({ x: 0, y: 0 }, { x: 50, y: 50 });
  expect(s.getState().error).toBe('error.noColor');
  s.getState().clearError();
  await s.getState().extract();
  expect(s.getState().error).toBe('error.noColor');
});

test('mod ve N kaydedilir; N kırpılır', async () => {
  const s = await picked();
  s.getState().setExtractMode('raw');
  s.getState().setExtractN(5000);
  expect(series(s).detect).toMatchObject({ mode: 'raw', n: 1000 });
  s.getState().setExtractN(7.6);
  expect(series(s).detect?.n).toBe(8);
  const h = s.getState().history;
  s.getState().setExtractN(NaN);
  expect(s.getState().history).toBe(h);
});

test('eğri modu: sonuç önce önizlemedir; Seriye ekle tek adımda ekler ve seçer', async () => {
  const s = await picked();
  const h = s.getState().history;
  await s.getState().extract();
  // Nothing in the project yet: only the preview.
  expect(s.getState().history).toBe(h);
  expect(series(s).parts).toHaveLength(0);
  const pv = s.getState().autoPreview!;
  expect(pv.parts).toHaveLength(1);
  const sp = pv.parts[0] as SplinePart;
  expect(sp.type).toBe('spline');
  for (const c of sp.controls) expect(Math.abs(c.y - 100.5)).toBeLessThanOrEqual(0.5);
  expect(s.getState().extractResult?.count).toBe(1);
  s.getState().addPreview();
  expect(s.getState().autoPreview).toBeNull();
  expect(series(s).parts.map(q => q.id)).toEqual([sp.id]);
  expect(s.getState().history.past).toHaveLength(h.past.length + 1);
  expect(s.getState().selection.parts).toEqual([{ seriesId: series(s).id, partId: sp.id }]);
  expect(s.getState().extractResult).toEqual({ count: 1, present: s.getState().history.present, added: true });
  s.getState().undo();
  expect(series(s).parts).toHaveLength(0);
});

test('başka alanla yeniden çıkarmak eklenmiş parçaları silmez: yeni sonuç yanına eklenir', async () => {
  const s = await picked();
  s.getState().addRectArea({ x: 0, y: 80 }, { x: 90, y: 120 });
  await s.getState().extract();
  s.getState().addPreview();
  const first = series(s).parts[0];
  s.getState().clearAreas();
  s.getState().addRectArea({ x: 110, y: 80 }, { x: 200, y: 120 });
  await s.getState().extract();
  expect(series(s).parts).toEqual([first]);
  s.getState().addPreview();
  expect(series(s).parts).toHaveLength(2);
  expect(series(s).parts[0]).toBe(first);
});

test('Vazgeç önizlemeyi atar; araç değişince de atılır; boş sonuç önizleme bırakmaz', async () => {
  const s = await picked();
  await s.getState().extract();
  s.getState().discardPreview();
  expect(s.getState().autoPreview).toBeNull();
  await s.getState().extract();
  s.getState().setTool('select');
  expect(s.getState().autoPreview).toBeNull();
  s.getState().setTool('auto');
  s.getState().addRectArea({ x: 0, y: 0 }, { x: 200, y: 50 });
  const h = s.getState().history;
  await s.getState().extract();
  expect(s.getState().history).toBe(h);
  expect(s.getState().autoPreview).toBeNull();
  expect(s.getState().extractResult?.count).toBe(0);
  expect(series(s).parts).toHaveLength(0);
});

test('kilitli seri ve piksel yokluğu uyarı', async () => {
  const s = await picked();
  s.getState().setSeriesLocked(series(s).id, true);
  await s.getState().extract();
  expect(s.getState().error).toBe('error.seriesLocked');
  const t = await setup(() => null);
  await t.getState().extract();
  expect(t.getState().error).toBe('error.noPixels');
});
