import type { RgbaImage } from '../core/color';
import { createColorHandler } from './colorProtocol';

const img = (): RgbaImage => {
  const data = new Uint8ClampedArray(4 * 4 * 4).fill(255);
  data.set([255, 0, 0, 255], 0);
  data.set([255, 0, 0, 255], 20);
  return { width: 4, height: 4, data };
};

test('görsel yokken maske isteği boş döner; image isteği yanıtsız', () => {
  const h = createColorHandler();
  expect(h({ type: 'mask', id: 1, color: [255, 0, 0], tolerance: 10 })).toEqual({ type: 'mask', id: 1, mask: null, count: 0 });
  expect(h({ type: 'image', image: img() })).toBeNull();
});

test('görsel sonrası maske eşleşenleri sayar', () => {
  const h = createColorHandler();
  h({ type: 'image', image: img() });
  const r = h({ type: 'mask', id: 7, color: [255, 0, 0], tolerance: 10 })!;
  if (r.type !== 'mask') throw new Error('mask expected');
  expect(r.id).toBe(7);
  expect(r.count).toBe(2);
  expect(r.mask![0]).toBe(1);
  expect(r.mask![5]).toBe(1);
});
