import { emptyDraft } from '../core/calibrationDraft';
import { ImageInputError } from '../canvas/imageInput';
import { screenToImage } from '../canvas/viewport';
import { createAppStore } from './store';

const fakeDecode = async () => ({ width: 4000, height: 3000, source: {} as CanvasImageSource });
const img = { name: 'fig.png', dataUrl: 'data:image/png;base64,AA' };

test('loadImage yeni proje kurar ve sığdırır', async () => {
  const s = createAppStore({ decode: fakeDecode });
  s.getState().setViewSize(848, 648);
  await s.getState().loadImage(img);
  expect(s.getState().history.present.image).toEqual(img);
  expect(s.getState().history.past).toHaveLength(0);
  expect(s.getState().decoded?.width).toBe(4000);
  expect(s.getState().viewport).toEqual({ scale: 0.2, offsetX: 24, offsetY: 24 });
});

test('çözme hatası → error, proje değişmez', async () => {
  const s = createAppStore({ decode: async () => { throw new ImageInputError('bad'); } });
  const before = s.getState().history;
  await s.getState().loadImage(img);
  expect(s.getState().error).toBe('error.decodeFailed');
  expect(s.getState().history).toBe(before);
  s.getState().clearError();
  expect(s.getState().error).toBeNull();
});

test('zoomStep ve zoomTo100 tuval merkezini sabit tutar', async () => {
  const s = createAppStore({ decode: fakeDecode });
  s.getState().setViewSize(848, 648);
  await s.getState().loadImage(img);
  s.getState().zoomTo100();
  expect(s.getState().viewport.scale).toBe(1);
  const c = screenToImage(s.getState().viewport, { x: 424, y: 324 });
  s.getState().zoomStep(1);
  const c2 = screenToImage(s.getState().viewport, { x: 424, y: 324 });
  expect(c2.x).toBeCloseTo(c.x, 9);
  expect(s.getState().viewport.scale).toBeCloseTo(1.25, 9);
  s.getState().zoomStep(-1);
  expect(s.getState().viewport.scale).toBeCloseTo(1, 9);
});

test('panBy, zoomAt, setCursor, fit', async () => {
  const s = createAppStore({ decode: fakeDecode });
  s.getState().setViewSize(848, 648);
  await s.getState().loadImage(img);
  s.getState().panBy(10, -10);
  expect(s.getState().viewport).toEqual({ scale: 0.2, offsetX: 34, offsetY: 14 });
  s.getState().zoomAt({ x: 0, y: 0 }, 2);
  expect(s.getState().viewport.scale).toBeCloseTo(0.4, 9);
  s.getState().fit();
  expect(s.getState().viewport).toEqual({ scale: 0.2, offsetX: 24, offsetY: 24 });
  s.getState().setCursor({ x: 1, y: 2 });
  expect(s.getState().cursor).toEqual({ x: 1, y: 2 });
});

async function loaded() {
  const s = createAppStore({ decode: async () => ({ width: 1000, height: 800, source: {} as CanvasImageSource }) });
  s.getState().setViewSize(800, 600);
  await s.getState().loadImage(img);
  return s;
}
const PTS = [{ x: 100, y: 700 }, { x: 900, y: 700 }, { x: 100, y: 700 }, { x: 100, y: 100 }];
async function calibrated() {
  const s = await loaded();
  for (const p of PTS) s.getState().placeCalPoint(p);
  s.getState().setCalValue('x1', '0');
  s.getState().setCalValue('x2', '10');
  s.getState().setCalValue('y1', '0');
  s.getState().setCalValue('y2', '60');
  s.getState().commitCal();
  return s;
}

test('görsel yüklenince kalibrasyon aracı açılır ve taslak boştur', async () => {
  const s = await loaded();
  expect(s.getState().tool).toBe('calibrate');
  expect(s.getState().calDraft).toEqual(emptyDraft());
  expect(s.getState().selectedCal).toBeNull();
});

test('dört yerleştirme sırayla; değerler girilip commitCal ile proje kalibre olur', async () => {
  const s = await loaded();
  s.getState().placeCalPoint(PTS[0]);
  expect(s.getState().calDraft?.points.x1).toEqual(PTS[0]);
  expect(s.getState().selectedCal).toBe('x1');
  s.getState().placeCalPoint(PTS[1]);
  expect(s.getState().selectedCal).toBe('x2');
  const s2 = await calibrated();
  expect(s2.getState().history.present.calibration).toEqual({
    x: { p1: PTS[0], v1: 0, p2: PTS[1], v2: 10, scale: 'linear' },
    y: { p1: PTS[2], v1: 0, p2: PTS[3], v2: 60, scale: 'linear' },
  });
});

test('dört nokta varken placeCalPoint yalnız seçimi kaldırır', async () => {
  const s = await calibrated();
  s.getState().selectCal('y1');
  const h = s.getState().history;
  s.getState().placeCalPoint({ x: 5, y: 5 });
  expect(s.getState().selectedCal).toBeNull();
  expect(s.getState().history).toBe(h);
});

test('geçersiz taslak projeyi değiştirmez', async () => {
  const s = await calibrated();
  const before = s.getState().history.present;
  s.getState().setCalScale('x', 'log');
  expect(s.getState().calDraft?.scale.x).toBe('log');
  expect(s.getState().history.present).toBe(before);
  s.getState().setCalValue('y2', 'abc');
  s.getState().commitCal();
  expect(s.getState().history.present).toBe(before);
});

test('setCalValue işlemez; moveCalPoint işlemez; commitCal bir kez işler', async () => {
  const s = await calibrated();
  const n = s.getState().history.past.length;
  s.getState().setCalValue('x2', '20');
  s.getState().moveCalPoint('x2', { x: 950, y: 700 });
  expect(s.getState().history.past.length).toBe(n);
  s.getState().commitCal();
  s.getState().commitCal();
  expect(s.getState().history.past.length).toBe(n + 1);
  expect(s.getState().history.present.calibration?.x.v2).toBe(20);
  expect(s.getState().history.present.calibration?.x.p2).toEqual({ x: 950, y: 700 });
});

test('nudgeCal seçili noktayı görsel pikselinde kaydırır ve bir kez işler', async () => {
  const s = await calibrated();
  const n = s.getState().history.past.length;
  s.getState().selectCal(null);
  s.getState().nudgeCal(10, 0);
  expect(s.getState().history.past.length).toBe(n);
  s.getState().selectCal('x1');
  s.getState().nudgeCal(10, -2);
  expect(s.getState().calDraft?.points.x1).toEqual({ x: 110, y: 698 });
  expect(s.getState().history.present.calibration?.x.p1).toEqual({ x: 110, y: 698 });
  expect(s.getState().history.past.length).toBe(n + 1);
});

test('geri al taslağı projeden yeniden kurar', async () => {
  const s = await calibrated();
  s.getState().setCalValue('x2', '20');
  s.getState().commitCal();
  s.getState().selectCal('x2');
  s.getState().undo();
  expect(s.getState().calDraft?.values.x2).toBe('10');
  expect(s.getState().selectedCal).toBeNull();
  s.getState().redo();
  expect(s.getState().calDraft?.values.x2).toBe('20');
});

test('resetCal kalibrasyonu siler ve geri alınabilir', async () => {
  const s = await calibrated();
  s.getState().resetCal();
  expect(s.getState().history.present.calibration).toBeNull();
  expect(s.getState().calDraft).toEqual(emptyDraft());
  s.getState().undo();
  expect(s.getState().history.present.calibration?.y.v2).toBe(60);
});

test('araç değişince taslak bırakılır; tekrar açınca projeden kurulur', async () => {
  const s = await calibrated();
  s.getState().setCalValue('x2', '99');
  s.getState().setTool('select');
  expect(s.getState().tool).toBe('select');
  expect(s.getState().calDraft).toBeNull();
  s.getState().setTool('calibrate');
  expect(s.getState().calDraft?.values.x2).toBe('10');
});

test('görsel yokken setCursor imleci boş bırakır', () => {
  const s = createAppStore({ decode: fakeDecode });
  s.getState().setCursor({ x: 1, y: 2 });
  expect(s.getState().cursor).toBeNull();
});

test('kaydedilmemiş taslakta geri al önce taslağı geri alır, eski düzenlemeye dokunmaz', async () => {
  const s = await calibrated();
  s.getState().setCalValue('x2', '20');
  s.getState().commitCal();
  const h = s.getState().history;
  s.getState().setCalScale('x', 'log');                 // X1 = 0 → geçersiz, işlenmez
  s.getState().undo();
  expect(s.getState().history).toBe(h);
  expect(s.getState().calDraft?.scale.x).toBe('linear');
  expect(s.getState().calDraft?.values.x2).toBe('20');
});

test('yarım yerleştirmede geri al son yerleştirilen noktayı kaldırır', async () => {
  const s = await loaded();
  s.getState().placeCalPoint(PTS[0]);
  s.getState().placeCalPoint(PTS[1]);
  s.getState().setCalValue('x1', '5');
  s.getState().undo();
  expect(s.getState().calDraft?.points.x2).toBeNull();
  expect(s.getState().calDraft?.points.x1).toEqual(PTS[0]);
  expect(s.getState().calDraft?.values.x1).toBe('5');
  s.getState().undo();
  expect(s.getState().calDraft?.points.x1).toBeNull();
});
