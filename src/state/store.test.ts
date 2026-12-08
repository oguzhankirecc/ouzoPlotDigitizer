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
