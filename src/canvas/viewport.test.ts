import {
  fitToView, imageToScreen, MAX_SCALE, MIN_SCALE, panBy, screenToImage, wheelFactor, zoomAt, zoomTo,
} from './viewport';

const v = { scale: 2, offsetX: 10, offsetY: 20 };

test('gidiş-dönüş', () => {
  expect(imageToScreen(v, { x: 5, y: 7 })).toEqual({ x: 20, y: 34 });
  expect(screenToImage(v, { x: 20, y: 34 })).toEqual({ x: 5, y: 7 });
});

test('zoomAt imleç altındaki görsel noktasını sabit tutar', () => {
  const z = zoomAt(v, { x: 100, y: 80 }, 3);
  expect(z.scale).toBe(6);
  const before = screenToImage(v, { x: 100, y: 80 }), after = screenToImage(z, { x: 100, y: 80 });
  expect(after.x).toBeCloseTo(before.x, 9); expect(after.y).toBeCloseTo(before.y, 9);
});

test('scale sınırları, NaN yok', () => {
  let z = v;
  for (let i = 0; i < 500; i++) z = zoomAt(z, { x: 0, y: 0 }, wheelFactor(-1000));
  expect(z.scale).toBe(MAX_SCALE);
  for (let i = 0; i < 500; i++) z = zoomAt(z, { x: 0, y: 0 }, wheelFactor(1000));
  expect(z.scale).toBe(MIN_SCALE);
  expect(Number.isFinite(z.offsetX) && Number.isFinite(z.offsetY)).toBe(true);
});

test('geçersiz çarpan görünümü değiştirmez', () => {
  expect(zoomAt(v, { x: 0, y: 0 }, NaN)).toEqual(v);
  expect(zoomAt(v, { x: 0, y: 0 }, 0)).toEqual(v);
});

test('fitToView ortalar ve 24 px boşluk bırakır', () => {
  expect(fitToView(4000, 3000, 848, 648)).toEqual({ scale: 0.2, offsetX: 24, offsetY: 24 });
  expect(fitToView(1000, 2000, 1048, 448)).toEqual({ scale: 0.2, offsetX: 424, offsetY: 24 });
});

test('çok küçük veya 0 alan → sınırlı, sonlu scale', () => {
  const f = fitToView(4000, 3000, 0, 0);
  expect(f.scale).toBe(MIN_SCALE);
  expect(Number.isFinite(f.offsetX) && Number.isFinite(f.offsetY)).toBe(true);
});

test('zoomTo ve panBy', () => {
  expect(zoomTo(v, { x: 10, y: 20 }, 1)).toEqual({ scale: 1, offsetX: 10, offsetY: 20 });
  expect(panBy(v, 5, -5)).toEqual({ scale: 2, offsetX: 15, offsetY: 15 });
});
