import { afterEach, vi } from 'vitest';
import { createFakeContext } from '../test/fakeCanvas';
import { HIGHLIGHT, maskToCanvas, maskToRgba } from './highlight';

afterEach(() => { vi.unstubAllGlobals(); });

test('maskToRgba: eşleşen piksel renkli, diğeri saydam', () => {
  expect(Array.from(maskToRgba(new Uint8Array([0, 1]), [0, 190, 255, 153]))).toEqual([0, 0, 0, 0, 0, 190, 255, 153]);
});

test('maskToCanvas: ImageData yoksa null', () => {
  vi.stubGlobal('ImageData', undefined);
  expect(maskToCanvas(new Uint8Array(4), 2, 2)).toBeNull();
});

test('maskToCanvas: görsel boyutunda tuval, putImageData ile', () => {
  vi.stubGlobal('ImageData', FakeImageData);
  const ctx = createFakeContext();
  const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx);
  const c = maskToCanvas(new Uint8Array([1, 0, 0, 0]), 2, 2)!;
  spy.mockRestore();
  expect([c.width, c.height]).toEqual([2, 2]);
  const put = ctx.calls.find(k => k[0] === 'putImageData')!;
  expect(Array.from((put[1] as { data: Uint8ClampedArray }).data.slice(0, 4))).toEqual(HIGHLIGHT);
});

class FakeImageData {
  data: Uint8ClampedArray;
  constructor(data: Uint8ClampedArray) { this.data = data; }
}
