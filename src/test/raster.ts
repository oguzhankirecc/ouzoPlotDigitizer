import type { Rgb, RgbaImage } from '../core/color';
import type { Vec2 } from '../core/types';

/** A white image. */
export function blank(width: number, height: number): RgbaImage {
  return { width, height, data: new Uint8ClampedArray(width * height * 4).fill(255) };
}

function segDist(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

function paint(img: RgbaImage, i: number, j: number, rgb: Rgb, a: number): void {
  if (a <= 0 || i < 0 || j < 0 || i >= img.width || j >= img.height) return;
  const k = (j * img.width + i) * 4;
  for (let c = 0; c < 3; c++) img.data[k + c] = Math.round(img.data[k + c] * (1 - a) + rgb[c] * a);
}

/**
 * Draws an anti-aliased polyline `width` px thick: a pixel's coverage falls off linearly over one
 * pixel around the edge, measured from its centre to the polyline.
 */
export function drawPolyline(img: RgbaImage, pts: Vec2[], width: number, rgb: Rgb): void {
  const r = width / 2 + 1;
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const i0 = Math.floor(Math.min(...xs) - r), i1 = Math.ceil(Math.max(...xs) + r);
  const j0 = Math.floor(Math.min(...ys) - r), j1 = Math.ceil(Math.max(...ys) + r);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const c = { x: i + 0.5, y: j + 0.5 };
    let d = Infinity;
    for (let k = 1; k < pts.length; k++) d = Math.min(d, segDist(c, pts[k - 1], pts[k]));
    paint(img, i, j, rgb, Math.min(1, Math.max(0, width / 2 + 0.5 - d)));
  }
}

/** Draws an anti-aliased filled disc. */
export function drawDisc(img: RgbaImage, c: Vec2, radius: number, rgb: Rgb): void {
  for (let j = Math.floor(c.y - radius - 1); j <= Math.ceil(c.y + radius + 1); j++) {
    for (let i = Math.floor(c.x - radius - 1); i <= Math.ceil(c.x + radius + 1); i++) {
      const d = Math.hypot(i + 0.5 - c.x, j + 0.5 - c.y);
      paint(img, i, j, rgb, Math.min(1, Math.max(0, radius + 0.5 - d)));
    }
  }
}

/** Samples of y = f(x) every `step` px from x0 to x1. */
export function curve(f: (x: number) => number, x0: number, x1: number, step = 1): Vec2[] {
  const out: Vec2[] = [];
  for (let x = x0; x <= x1 + 1e-9; x += step) out.push({ x, y: f(x) });
  return out;
}

/** Mean distance from `pts` to the polyline `truth` (dense). */
export function meanDistance(pts: Vec2[], truth: Vec2[]): number {
  let sum = 0;
  for (const p of pts) {
    let d = Infinity;
    for (let k = 1; k < truth.length; k++) d = Math.min(d, segDist(p, truth[k - 1], truth[k]));
    sum += d;
  }
  return sum / pts.length;
}
