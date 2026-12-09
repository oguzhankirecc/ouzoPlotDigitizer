import {
  backgroundColor, colorDistance, matchMask, parseHex, pixelAt, snapToLine, toHex, type Rgb, type RgbaImage,
} from './color';
import type { Vec2 } from './types';

const WHITE: Rgb = [255, 255, 255];
const RED: Rgb = [214, 51, 108];

function blank(w: number, h: number): RgbaImage {
  return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4).fill(255) };
}
function put(img: RgbaImage, i: number, j: number, c: Rgb, cover = 1) {
  const k = (j * img.width + i) * 4;
  for (let ch = 0; ch < 3; ch++) img.data[k + ch] = Math.round(img.data[k + ch] * (1 - cover) + c[ch] * cover);
}
function segDist(p: Vec2, a: Vec2, b: Vec2) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}
/** Anti-aliased line: coverage from the distance of each pixel centre to the segment. */
function renderLine(img: RgbaImage, a: Vec2, b: Vec2, thickness: number, c: Rgb) {
  for (let j = 0; j < img.height; j++) for (let i = 0; i < img.width; i++) {
    const d = segDist({ x: i + 0.5, y: j + 0.5 }, a, b);
    const cover = Math.max(0, Math.min(1, thickness / 2 + 0.5 - d));
    if (cover > 0) put(img, i, j, c, cover);
  }
}
const lineDist = (p: Vec2, a: Vec2, b: Vec2) =>
  Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / Math.hypot(b.x - a.x, b.y - a.y);

test('hex dönüşümleri', () => {
  expect(parseHex('#E8590C')).toEqual([232, 89, 12]);
  for (const bad of ['#abc', 'red', '#12345g', '', 'e8590c']) expect(parseHex(bad)).toBeNull();
  expect(toHex([232, 89, 12])).toBe('#e8590c');
  expect(toHex([0, 0, 0])).toBe('#000000');
});

test('colorDistance 0–100', () => {
  expect(colorDistance([0, 0, 0], [255, 255, 255])).toBeCloseTo(100, 9);
  expect(colorDistance(RED, RED)).toBe(0);
});

test('pixelAt içeride renk, dışarıda null', () => {
  const img = blank(10, 10);
  put(img, 3, 4, RED);
  expect(pixelAt(img, 3.7, 4.2)).toEqual(RED);
  expect(pixelAt(img, -0.1, 0)).toBeNull();
  expect(pixelAt(img, 10, 0)).toBeNull();
  expect(pixelAt(img, 0, 10)).toBeNull();
});

test('matchMask: sayı ve indeksler; tolerans 0 tam eşleşme', () => {
  const img = blank(10, 10);
  put(img, 1, 1, RED); put(img, 2, 1, RED); put(img, 5, 9, [210, 51, 108]);
  const m = matchMask(img, RED, 10);
  expect(m.count).toBe(3);
  expect([...m.mask].flatMap((v, i) => (v ? [i] : []))).toEqual([11, 12, 95]);
  expect(matchMask(img, RED, 0).count).toBe(2);
});

test('backgroundColor beyaz ağırlıklı görselde beyaz', () => {
  const img = blank(100, 100);
  for (let j = 0; j < 10; j++) for (let i = 0; i < 100; i++) put(img, i, j, RED);
  const bg = backgroundColor(img);
  expect(Math.min(...bg)).toBeGreaterThanOrEqual(250);
});

describe('snapToLine kabul: merkez hattına ≤ 0,5 px', () => {
  for (const thickness of [1, 2, 3, 5]) {
    for (const angle of [0, 30, 45, 90]) {
      test(`kalınlık ${thickness}, açı ${angle}°`, () => {
        const img = blank(200, 200);
        const rad = (angle * Math.PI) / 180;
        const c = { x: 100.3, y: 99.7 };
        const a = { x: c.x - Math.cos(rad) * 90, y: c.y - Math.sin(rad) * 90 };
        const b = { x: c.x + Math.cos(rad) * 90, y: c.y + Math.sin(rad) * 90 };
        renderLine(img, a, b, thickness, RED);
        const bg = backgroundColor(img);
        const n = { x: -Math.sin(rad), y: Math.cos(rad) };
        for (let k = 0; k < 10; k++) {
          const along = -40 + k * 9;
          const off = (k % 2 ? 1 : -1) * (1 + (k % 6));
          const p = { x: c.x + Math.cos(rad) * along + n.x * off, y: c.y + Math.sin(rad) * along + n.y * off };
          for (const target of [RED, null] as const) {
            const q = snapToLine(img, p, { target, tolerance: 25, radius: 10, background: bg });
            expect(q, `${JSON.stringify(p)} ${target}`).not.toBeNull();
            expect(lineDist(q!, a, b)).toBeLessThanOrEqual(0.5);
          }
        }
      });
    }
  }
});

test('yarıçapta eşleşme yoksa null', () => {
  const img = blank(100, 100);
  renderLine(img, { x: 0, y: 50 }, { x: 100, y: 50 }, 3, RED);
  expect(snapToLine(img, { x: 50, y: 20 }, { target: RED, tolerance: 25, radius: 10, background: WHITE })).toBeNull();
  expect(snapToLine(img, { x: 50, y: 20 }, { target: null, tolerance: 25, radius: 10, background: WHITE })).toBeNull();
});

test('çizgi ucuna yakın tık sonlu ve çizgide', () => {
  const img = blank(100, 100);
  const a = { x: 20, y: 50.5 }, b = { x: 80, y: 50.5 };
  renderLine(img, a, b, 3, RED);
  const q = snapToLine(img, { x: 81, y: 53 }, { target: RED, tolerance: 25, radius: 10, background: WHITE })!;
  expect(Number.isFinite(q.x) && Number.isFinite(q.y)).toBe(true);
  expect(lineDist(q, a, b)).toBeLessThanOrEqual(0.5);
});

test('kesişimde sonuç sonlu ve çizgilerden birinin üstünde', () => {
  const img = blank(100, 100);
  const a1 = { x: 10, y: 50 }, b1 = { x: 90, y: 50 }, a2 = { x: 50, y: 10 }, b2 = { x: 50, y: 90 };
  renderLine(img, a1, b1, 3, RED);
  renderLine(img, a2, b2, 3, RED);
  const q = snapToLine(img, { x: 53, y: 53 }, { target: RED, tolerance: 25, radius: 10, background: WHITE })!;
  expect(Number.isFinite(q.x) && Number.isFinite(q.y)).toBe(true);
  expect(Math.min(lineDist(q, a1, b1), lineDist(q, a2, b2))).toBeLessThanOrEqual(1);
});

test('tek eşleşen piksel → piksel merkezi', () => {
  const img = blank(50, 50);
  put(img, 20, 30, RED);
  expect(snapToLine(img, { x: 22, y: 28 }, { target: RED, tolerance: 5, radius: 10, background: WHITE })).toEqual({ x: 20.5, y: 30.5 });
});

test('4000×3000 maske makul sürede', () => {
  const img = blank(4000, 3000);
  const t0 = performance.now();
  const m = matchMask(img, RED, 25);
  expect(performance.now() - t0).toBeLessThan(1500);
  expect(m.count).toBe(0);
});
