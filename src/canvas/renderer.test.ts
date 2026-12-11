import { createFakeContext } from '../test/fakeCanvas';
import { drawScene } from './renderer';

const image = { width: 400, height: 300, source: {} as CanvasImageSource };

test('arka plan + dönüşümlü görsel', () => {
  const ctx = createFakeContext();
  drawScene(ctx, { width: 800, height: 600, dpr: 2, viewport: { scale: 0.5, offsetX: 10, offsetY: 20 }, image });
  expect(ctx.calls).toContainEqual(['fillRect', 0, 0, 800, 600]);
  expect(ctx.calls).toContainEqual(['setTransform', 1, 0, 0, 1, 20, 40]);
  expect(ctx.calls).toContainEqual(['drawImage', image.source, 0, 0]);
  expect(ctx.props.imageSmoothingEnabled).toBe(true);
});

test('scale ≥ 4 → yumuşatma kapalı', () => {
  const ctx = createFakeContext();
  drawScene(ctx, { width: 100, height: 100, dpr: 1, viewport: { scale: 4, offsetX: 0, offsetY: 0 }, image });
  expect(ctx.props.imageSmoothingEnabled).toBe(false);
});

test('scale ≥ 16 → piksel ızgarası, altında yok', () => {
  const at = (scale: number) => {
    const c = createFakeContext();
    drawScene(c, { width: 100, height: 100, dpr: 1, viewport: { scale, offsetX: 0, offsetY: 0 }, image });
    return c.calls.filter(k => k[0] === 'stroke').length;
  };
  expect(at(16)).toBeGreaterThan(0);
  expect(at(8)).toBe(0);
});

test('ızgara yalnız görünen pikseller için çizilir', () => {
  const c = createFakeContext();
  drawScene(c, { width: 100, height: 100, dpr: 1, viewport: { scale: 20, offsetX: 0, offsetY: 0 }, image });
  const lines = c.calls.filter(k => k[0] === 'moveTo').length;
  expect(lines).toBeLessThanOrEqual(2 * (100 / 20 + 2));
});

test('görsel yoksa yalnız arka plan', () => {
  const ctx = createFakeContext();
  drawScene(ctx, { width: 10, height: 10, dpr: 1, viewport: { scale: 1, offsetX: 0, offsetY: 0 }, image: null });
  expect(ctx.calls.some(c => c[0] === 'drawImage')).toBe(false);
  expect(ctx.calls).toContainEqual(['fillRect', 0, 0, 10, 10]);
});

test('overlay görselden hemen sonra aynı dönüşümle çizilir', () => {
  const ctx = createFakeContext();
  const overlay = {} as CanvasImageSource;
  drawScene(ctx, { width: 10, height: 10, dpr: 1, viewport: { scale: 1, offsetX: 0, offsetY: 0 }, image, overlay });
  const draws = ctx.calls.filter(c => c[0] === 'drawImage');
  expect(draws).toEqual([['drawImage', image.source, 0, 0], ['drawImage', overlay, 0, 0]]);
});

test('arama alanı kesikli dikdörtgen olarak ekran koordinatında çizilir', () => {
  const ctx = createFakeContext();
  drawScene(ctx, { width: 10, height: 10, dpr: 1, viewport: { scale: 2, offsetX: 5, offsetY: 7 }, image, areas: [{ type: 'rect', x: 10, y: 20, width: 30, height: 40 }] });
  expect(ctx.calls).toContainEqual(['strokeRect', 25, 47, 60, 80]);
  expect(ctx.calls.some(c => c[0] === 'setLineDash' && (c[1] as number[]).length > 0)).toBe(true);
});
