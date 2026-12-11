import type { Vec2 } from './types';

/** Image pixels, row by row, RGBA. Pixel (i, j) covers [i, i+1) × [j, j+1); its centre is (i + 0.5, j + 0.5). */
export interface RgbaImage { width: number; height: number; data: Uint8ClampedArray }
export type Rgb = [number, number, number];

export const DEFAULT_TOLERANCE = 25;
/** Length of the RGB cube's diagonal: the largest possible colour distance. */
const MAX_DIST = 255 * Math.sqrt(3);

export function parseHex(hex: string): Rgb | null {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
}

export function toHex(c: Rgb): string {
  return `#${c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
}

/** Euclidean RGB distance scaled to 0–100 (black to white is 100). */
export function colorDistance(a: Rgb, b: Rgb): number {
  return (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / MAX_DIST) * 100;
}

/** Colour of the pixel containing image point (x, y), or null outside the image. */
export function pixelAt(img: RgbaImage, x: number, y: number): Rgb | null {
  const i = Math.floor(x), j = Math.floor(y);
  if (!(i >= 0 && j >= 0 && i < img.width && j < img.height)) return null;
  const k = (j * img.width + i) * 4;
  return [img.data[k], img.data[k + 1], img.data[k + 2]];
}

/** Squared RGB distance below which a pixel matches at `tolerance` (0–100). */
const threshold2 = (tolerance: number) => ((tolerance / 100) * MAX_DIST) ** 2;

function matchesAt(img: RgbaImage, i: number, j: number, target: Rgb, t2: number): boolean {
  const k = (j * img.width + i) * 4;
  const dr = img.data[k] - target[0], dg = img.data[k + 1] - target[1], db = img.data[k + 2] - target[2];
  return dr * dr + dg * dg + db * db <= t2;
}

/** 1 for every pixel within `tolerance` of `target`. */
export function matchMask(img: RgbaImage, target: Rgb, tolerance: number): { mask: Uint8Array; count: number } {
  const n = img.width * img.height;
  const mask = new Uint8Array(n);
  const t2 = threshold2(tolerance);
  const d = img.data;
  const [r, g, b] = target;
  let count = 0;
  for (let p = 0, k = 0; p < n; p++, k += 4) {
    const dr = d[k] - r, dg = d[k + 1] - g, db = d[k + 2] - b;
    if (dr * dr + dg * dg + db * db <= t2) { mask[p] = 1; count++; }
  }
  return { mask, count };
}

/** Most frequent colour (32 levels per channel), sampling every 4th row and column; the average of that bucket. */
export function backgroundColor(img: RgbaImage): Rgb {
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  let best: { n: number; r: number; g: number; b: number } | null = null;
  for (let j = 0; j < img.height; j += 4) {
    for (let i = 0; i < img.width; i += 4) {
      const k = (j * img.width + i) * 4;
      const r = img.data[k], g = img.data[k + 1], b = img.data[k + 2];
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      let e = buckets.get(key);
      if (!e) { e = { n: 0, r: 0, g: 0, b: 0 }; buckets.set(key, e); }
      e.n++; e.r += r; e.g += g; e.b += b;
      if (!best || e.n > best.n) best = e;
    }
  }
  if (!best) return [255, 255, 255];
  return [best.r / best.n, best.g / best.n, best.b / best.n];
}

/** Pixels sampled at most when looking for the image's main colours. */
const PALETTE_SAMPLES = 400_000;
/** Colours closer than this (0–100) to the background, or to each other, are not listed apart. */
const PALETTE_BG = 12;
const PALETTE_APART = 15;
/** A colour this close (0–100) to a mix of the background and a listed colour is that colour's anti-aliased edge. */
const PALETTE_BLEND = 6;

/** Distance (0–100) from `c` to the segment between the colours `a` and `b`. */
function blendDistance(c: Rgb, a: Rgb, b: Rgb): number {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((c[0] - a[0]) * d[0] + (c[1] - a[1]) * d[1] + (c[2] - a[2]) * d[2]) / l2));
  return colorDistance(c, [a[0] + t * d[0], a[1] + t * d[1], a[2] + t * d[2]]);
}

/**
 * The image's main colours other than the background, most common first (at most `count`):
 * colours are grouped 5 bits per channel; groups near the background, near a colour already
 * listed, or on the blend between the two (anti-aliased edges) are left out.
 */
/**
 * The palette colour that is most likely the axes and grid rather than a data curve: the darkest one,
 * when it is dark enough to be near-black. Null when none is.
 */
export function likelyAxisColor(palette: Rgb[]): Rgb | null {
  const lum = (c: Rgb) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  let best: Rgb | null = null;
  for (const c of palette) if (lum(c) < 70 && (!best || lum(c) < lum(best))) best = c;
  return best;
}

export function dominantColors(img: RgbaImage, background: Rgb, count = 6): Rgb[] {
  const step = Math.max(1, Math.ceil(Math.sqrt((img.width * img.height) / PALETTE_SAMPLES)));
  const bins = new Map<number, { n: number; r: number; g: number; b: number }>();
  let total = 0;
  for (let j = 0; j < img.height; j += step) {
    for (let i = 0; i < img.width; i += step) {
      const k = (j * img.width + i) * 4;
      const c: Rgb = [img.data[k], img.data[k + 1], img.data[k + 2]];
      if (colorDistance(c, background) < PALETTE_BG) continue;
      const key = ((c[0] >> 3) << 10) | ((c[1] >> 3) << 5) | (c[2] >> 3);
      let e = bins.get(key);
      if (!e) { e = { n: 0, r: 0, g: 0, b: 0 }; bins.set(key, e); }
      e.n++; e.r += c[0]; e.g += c[1]; e.b += c[2];
      total++;
    }
  }
  const minCount = Math.max(3, total * 0.002);
  const out: Rgb[] = [];
  for (const e of [...bins.values()].sort((a, b) => b.n - a.n)) {
    if (out.length >= count || e.n < minCount) break;
    const c: Rgb = [Math.round(e.r / e.n), Math.round(e.g / e.n), Math.round(e.b / e.n)];
    if (out.some(q => colorDistance(c, q) < PALETTE_APART || blendDistance(c, background, q) < PALETTE_BLEND)) continue;
    out.push(c);
  }
  return out;
}

export interface SnapOptions {
  /** Colour of the line; null picks the pixel in reach that differs most from `background`. */
  target: Rgb | null;
  tolerance: number;
  /** Search radius in image px; nothing in reach → null. */
  radius: number;
  background: Rgb;
}

/** Radius of the neighbourhood that measures the line's local centre and direction, in image px. */
const CENTRE_R = 6;
const ITERATIONS = 8;

/**
 * Moves `p` onto the centre line of the nearest matching line: starting at the nearest matching
 * pixel, it repeatedly takes the matching pixels around the current estimate, fits their mean and
 * main direction, and projects `p` onto that line. Null when nothing matches within `radius`.
 */
export function snapToLine(img: RgbaImage, p: Vec2, opts: SnapOptions): Vec2 | null {
  const reach = opts.radius + CENTRE_R + 1;
  const i0 = Math.max(0, Math.floor(p.x - reach)), i1 = Math.min(img.width - 1, Math.ceil(p.x + reach));
  const j0 = Math.max(0, Math.floor(p.y - reach)), j1 = Math.min(img.height - 1, Math.ceil(p.y + reach));
  if (i0 > i1 || j0 > j1) return null;
  const inReach = (i: number, j: number) => Math.hypot(i + 0.5 - p.x, j + 0.5 - p.y) <= opts.radius;

  let target = opts.target;
  if (!target) {
    let far = -1;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (!inReach(i, j)) continue;
      const c = pixelAt(img, i, j)!;
      const d = colorDistance(c, opts.background);
      if (d > far) { far = d; target = c; }
    }
    if (!target || far <= opts.tolerance) return null;
  }
  const t2 = threshold2(opts.tolerance);

  let c: Vec2 | null = null;
  let nearest = Infinity;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    if (!inReach(i, j) || !matchesAt(img, i, j, target, t2)) continue;
    const d = Math.hypot(i + 0.5 - p.x, j + 0.5 - p.y);
    if (d < nearest) { nearest = d; c = { x: i + 0.5, y: j + 0.5 }; }
  }
  if (!c) return null;

  for (let it = 0; it < ITERATIONS; it++) {
    let n = 0, sx = 0, sy = 0;
    const pts: Vec2[] = [];
    const a0 = Math.max(i0, Math.floor(c.x - CENTRE_R)), a1 = Math.min(i1, Math.ceil(c.x + CENTRE_R));
    const b0 = Math.max(j0, Math.floor(c.y - CENTRE_R)), b1 = Math.min(j1, Math.ceil(c.y + CENTRE_R));
    for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) {
      const x = i + 0.5, y = j + 0.5;
      if (Math.hypot(x - c.x, y - c.y) > CENTRE_R || !matchesAt(img, i, j, target, t2)) continue;
      pts.push({ x, y }); n++; sx += x; sy += y;
    }
    if (n === 0) break;
    const m = { x: sx / n, y: sy / n };
    if (n === 1) { c = m; break; }
    let xx = 0, yy = 0, xy = 0;
    for (const q of pts) { const dx = q.x - m.x, dy = q.y - m.y; xx += dx * dx; yy += dy * dy; xy += dx * dy; }
    const theta = 0.5 * Math.atan2(2 * xy, xx - yy);
    const d = { x: Math.cos(theta), y: Math.sin(theta) };
    const t = (p.x - m.x) * d.x + (p.y - m.y) * d.y;
    const next = { x: m.x + t * d.x, y: m.y + t * d.y };
    const moved = Math.hypot(next.x - c.x, next.y - c.y);
    c = next;
    if (moved < 0.01) break;
  }
  return Number.isFinite(c.x) && Number.isFinite(c.y) ? c : null;
}
