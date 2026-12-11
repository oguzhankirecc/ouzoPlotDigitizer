import { blank, curve, drawPolyline } from '../test/raster';
import { colorDistance, dominantColors, type Rgb } from './color';

const WHITE: Rgb = [255, 255, 255];

test('arka plan dışındaki ana renkler, en yaygını önce; kenar karışımları ayrı renk sayılmaz', () => {
  const img = blank(400, 300);
  const RED: Rgb = [214, 51, 108], BLUE: Rgb = [28, 126, 214], GREEN: Rgb = [43, 138, 62], BLACK: Rgb = [0, 0, 0];
  drawPolyline(img, [{ x: 20, y: 20 }, { x: 20, y: 280 }, { x: 380, y: 280 }], 2, BLACK);
  drawPolyline(img, curve(x => 150 + 60 * Math.sin(x / 40), 30, 370), 4, RED);
  drawPolyline(img, curve(x => 80 + x / 5, 30, 370), 3, BLUE);
  drawPolyline(img, curve(() => 220, 30, 370), 2, GREEN);
  const got = dominantColors(img, WHITE);
  expect(got.length).toBeGreaterThanOrEqual(4);
  expect(got.length).toBeLessThanOrEqual(6);
  for (const want of [RED, BLUE, GREEN, BLACK]) expect(got.some(c => colorDistance(c, want) < 6)).toBe(true);
  // Kalan renkler (varsa) hiçbir ana rengin açık tonu değil.
  expect(got.every(c => [RED, BLUE, GREEN, BLACK].some(w => colorDistance(c, w) < 6))).toBe(true);
  expect(colorDistance(got[0], RED)).toBeLessThan(6);
});

test('boş görselde renk yok; sınır uygulanır', () => {
  expect(dominantColors(blank(50, 50), WHITE)).toEqual([]);
  const img = blank(200, 100);
  const colors: Rgb[] = [[255, 0, 0], [0, 160, 0], [0, 0, 255], [240, 160, 0], [150, 0, 200], [0, 170, 190], [90, 60, 30], [0, 0, 0]];
  colors.forEach((c, k) => drawPolyline(img, [{ x: 10 + k * 22, y: 10 }, { x: 10 + k * 22, y: 90 }], 6, c));
  expect(dominantColors(img, WHITE, 6)).toHaveLength(6);
});
