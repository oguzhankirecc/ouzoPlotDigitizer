import { type Rgb, type RgbaImage } from './color';
import { fitControls } from './freehand';
import { splineToPolyline } from './spline';
import type { ExtractMode, Rect, Region, Vec2 } from './types';

const MAX_DIST = 255 * Math.sqrt(3);

/** Integer pixel bounds (inclusive) of `area` within the image, or null when they do not overlap. */
export function areaBounds(area: Rect | null, width: number, height: number): { i0: number; i1: number; j0: number; j1: number } | null {
  const a = area ?? { x: 0, y: 0, width, height };
  const i0 = Math.max(0, Math.floor(a.x)), i1 = Math.min(width - 1, Math.ceil(a.x + a.width) - 1);
  const j0 = Math.max(0, Math.floor(a.y)), j1 = Math.min(height - 1, Math.ceil(a.y + a.height) - 1);
  return i0 > i1 || j0 > j1 ? null : { i0, i1, j0, j1 };
}

/**
 * Where the search may look: the union of `regions` as a pixel mask (1 = inside) and its bounding
 * rectangle. No regions = the whole image (mask null); regions off the image = an empty bound.
 */
export function regionMask(regions: Region[] | undefined, width: number, height: number): { inside: Uint8Array | null; bounds: Rect | null } {
  if (!regions || regions.length === 0) return { inside: null, bounds: { x: 0, y: 0, width, height } };
  const inside = new Uint8Array(width * height);
  let i0 = width, i1 = -1, j0 = height, j1 = -1;
  const set = (i: number, j: number) => {
    inside[j * width + i] = 1;
    if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j;
  };
  for (const r of regions) {
    if (r.type === 'rect') {
      const b = areaBounds(r, width, height);
      if (b) for (let j = b.j0; j <= b.j1; j++) for (let i = b.i0; i <= b.i1; i++) set(i, j);
      continue;
    }
    // A brush stroke: every pixel centre within `radius` of the stroke's polyline.
    const pts = r.points.length === 1 ? [r.points[0], r.points[0]] : r.points;
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], c = pts[k];
      const b = areaBounds({
        x: Math.min(a.x, c.x) - r.radius, y: Math.min(a.y, c.y) - r.radius,
        width: Math.abs(a.x - c.x) + 2 * r.radius, height: Math.abs(a.y - c.y) + 2 * r.radius,
      }, width, height);
      if (!b) continue;
      const dx = c.x - a.x, dy = c.y - a.y, l2 = dx * dx + dy * dy, r2 = r.radius * r.radius;
      for (let j = b.j0; j <= b.j1; j++) for (let i = b.i0; i <= b.i1; i++) {
        const px = i + 0.5 - a.x, py = j + 0.5 - a.y;
        const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy) / l2));
        const ex = px - t * dx, ey = py - t * dy;
        if (ex * ex + ey * ey <= r2) set(i, j);
      }
    }
  }
  return { inside, bounds: i1 < 0 ? null : { x: i0, y: j0, width: i1 - i0 + 1, height: j1 - j0 + 1 } };
}

/** 1 for pixels within `tolerance` of `target` inside `area` (null = the whole image) and, when given, where `inside` is set. */
export function maskInArea(
  img: RgbaImage, target: Rgb, tolerance: number, area: Rect | null, inside: Uint8Array | null = null,
): { mask: Uint8Array; count: number } {
  const mask = new Uint8Array(img.width * img.height);
  const b = areaBounds(area, img.width, img.height);
  if (!b) return { mask, count: 0 };
  const t2 = ((tolerance / 100) * MAX_DIST) ** 2;
  const d = img.data;
  let count = 0;
  for (let j = b.j0; j <= b.j1; j++) {
    for (let i = b.i0; i <= b.i1; i++) {
      const p = j * img.width + i, k = p * 4;
      if (inside && !inside[p]) continue;
      const dr = d[k] - target[0], dg = d[k + 1] - target[1], db = d[k + 2] - target[2];
      if (dr * dr + dg * dg + db * db <= t2) { mask[p] = 1; count++; }
    }
  }
  return { mask, count };
}

export interface Run { start: number; end: number }

/** Vertical runs of set pixels in column `i` between rows j0 and j1; runs a 1 px gap apart are one. */
export function columnRuns(mask: Uint8Array, width: number, _height: number, i: number, j0: number, j1: number): Run[] {
  const runs: Run[] = [];
  let cur: Run | null = null;
  for (let j = j0; j <= j1; j++) {
    if (!mask[j * width + i]) continue;
    if (cur && j - cur.end <= 2) cur.end = j;
    else { cur = { start: j, end: j }; runs.push(cur); }
  }
  return runs;
}

/** Chains a run may jump this many px off the prediction beyond its own half length. */
const JUMP = 3;
/** Columns a chain may go without a run (dash gaps) before it ends. */
const MAX_GAP = 12;
/** Chains matching fewer columns are noise. */
const MIN_COLUMNS = 10;
/** Points the slope and typical thickness look back over. */
const LOOKBACK = 5;

interface Chain { pts: Vec2[]; lens: number[]; miss: number; matched: number }

const centre = (r: Run) => (r.start + r.end + 1) / 2;
const runLen = (r: Run) => r.end - r.start + 1;

function predict(c: Chain, x: number): number {
  const last = c.pts[c.pts.length - 1];
  const first = c.pts[Math.max(0, c.pts.length - LOOKBACK)];
  const slope = last.x === first.x ? 0 : (last.y - first.y) / (last.x - first.x);
  return last.y + slope * (x - last.x);
}

function typical(c: Chain): number {
  const l = c.lens.slice(-LOOKBACK);
  return l.reduce((a, b) => a + b, 0) / l.length;
}

/**
 * Follows the lines in `mask` column by column (left to right within `area`): each column's runs
 * are linked to the open chains by straight-line prediction. A run far thicker than a chain's own
 * line is two lines crossing: the chain coasts straight through it. Dash gaps of up to MAX_GAP
 * columns are bridged. Returns each chain's points (run centres), left to right.
 */
export function traceChains(mask: Uint8Array, width: number, height: number, area: Rect | null): Vec2[][] {
  const b = areaBounds(area, width, height);
  if (!b) return [];
  const open: Chain[] = [];
  const done: Chain[] = [];
  for (let i = b.i0; i <= b.i1; i++) {
    const x = i + 0.5;
    const runs = columnRuns(mask, width, height, i, b.j0, b.j1);
    const pairs: Array<{ c: Chain; r: number; d: number; pred: number }> = [];
    for (const c of open) {
      const pred = predict(c, x);
      runs.forEach((r, k) => {
        const d = Math.abs(centre(r) - pred);
        if (d <= runLen(r) / 2 + JUMP) pairs.push({ c, r: k, d, pred });
      });
    }
    pairs.sort((p, q) => p.d - q.d);
    // A run in reach of two chains, or far thicker than a chain's line, is lines crossing:
    // those chains coast straight through it while their prediction stays inside it.
    const wanted = new Map<number, number>();
    for (const q of pairs) wanted.set(q.r, (wanted.get(q.r) ?? 0) + 1);
    const claimed = new Set<number>();
    const touched = new Set<number>();
    const served = new Set<Chain>();
    for (const { c, r, pred } of pairs) {
      if (served.has(c) || claimed.has(r)) continue;
      const run = runs[r];
      const crossing = (wanted.get(r) ?? 0) > 1 || (c.lens.length >= 3 && runLen(run) > 1.5 * typical(c) + 1);
      if (crossing) {
        if (pred < run.start - 1 || pred > run.end + 2) continue;
        c.pts.push({ x, y: pred });
        c.miss = 0;
        served.add(c);
        touched.add(r);
        continue;
      }
      c.pts.push({ x, y: centre(run) });
      c.lens.push(runLen(run));
      c.miss = 0;
      c.matched++;
      served.add(c);
      claimed.add(r);
    }
    for (let k = open.length - 1; k >= 0; k--) {
      const c = open[k];
      if (served.has(c)) continue;
      if (++c.miss > MAX_GAP) { done.push(c); open.splice(k, 1); }
    }
    runs.forEach((r, k) => {
      if (!claimed.has(k) && !touched.has(k)) open.push({ pts: [{ x, y: centre(r) }], lens: [runLen(r)], miss: 0, matched: 1 });
    });
  }
  done.push(...open);
  return done
    .filter(c => c.matched >= MIN_COLUMNS)
    .sort((p, q) => p.pts[0].x - q.pts[0].x || p.pts[0].y - q.pts[0].y)
    .map(c => c.pts);
}

/** Largest distance a fitted spline may stray from the chain, in image px. */
const FIT_TOLERANCE = 1;
const FIT_MAX_CONTROLS = 40;
const FIT_SAMPLES = 16;

function segDist(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

/** Largest distance from `pts` (in travel order) to the polyline `dense`, searched near a moving index. */
function maxDeviation(pts: Vec2[], dense: Vec2[]): number {
  let worst = 0, at = 0;
  for (const p of pts) {
    let best = Infinity, bestK = at;
    const lo = Math.max(1, at - 2 * FIT_SAMPLES), hi = Math.min(dense.length - 1, at + 4 * FIT_SAMPLES);
    for (let k = lo; k <= hi; k++) {
      const d = segDist(p, dense[k - 1], dense[k]);
      if (d < best) { best = d; bestK = k; }
    }
    at = bestK;
    worst = Math.max(worst, best);
  }
  return worst;
}

/** Fewest controls (picked from the chain, RDP order) whose spline stays within FIT_TOLERANCE of it. */
export function fitSpline(pts: Vec2[]): Vec2[] {
  let controls: Vec2[] = [];
  for (let count = 2; count <= FIT_MAX_CONTROLS; count++) {
    const next = fitControls(pts, count);
    if (next.length < 2) return [];
    if (next.length < count && controls.length === next.length) return controls;
    controls = next;
    if (maxDeviation(pts, splineToPolyline(controls, { samplesPerSegment: FIT_SAMPLES })) <= FIT_TOLERANCE) return controls;
  }
  return controls;
}

/** Moving average over `half` points each side (fewer near the ends, so the ends stay put). */
function smooth(pts: Vec2[], half: number): Vec2[] {
  return pts.map((_, k) => {
    const h = Math.min(half, k, pts.length - 1 - k);
    let x = 0, y = 0;
    for (let m = k - h; m <= k + h; m++) { x += pts[m].x; y += pts[m].y; }
    return { x: x / (2 * h + 1), y: y / (2 * h + 1) };
  });
}

/** `n` points evenly spaced by arc length along the polyline, ends included. */
export function resampleArc(pts: Vec2[], n: number): Vec2[] {
  if (pts.length === 0) return [];
  if (pts.length === 1 || n < 2) return [{ ...pts[0] }];
  const cum = [0];
  for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y));
  const total = cum[cum.length - 1];
  const out: Vec2[] = [];
  let seg = 1;
  for (let m = 0; m < n; m++) {
    if (m === n - 1) { out.push({ ...pts[pts.length - 1] }); break; }
    const s = (total * m) / (n - 1);
    while (seg < pts.length - 1 && cum[seg] < s) seg++;
    const len = cum[seg] - cum[seg - 1];
    const t = len === 0 ? 0 : (s - cum[seg - 1]) / len;
    out.push({ x: pts[seg - 1].x + (pts[seg].x - pts[seg - 1].x) * t, y: pts[seg - 1].y + (pts[seg].y - pts[seg - 1].y) * t });
  }
  return out;
}

/** Markers smaller than this many pixels are noise; longer than MARKER_MAX px across are lines. */
const MARKER_MIN_PIXELS = 3;
const MARKER_MAX = 40;

/** Centroids of the mask's 8-connected blobs that are marker-sized, sorted by x. */
export function findMarkers(mask: Uint8Array, width: number, height: number, area: Rect | null): Vec2[] {
  const b = areaBounds(area, width, height);
  if (!b) return [];
  const seen = new Uint8Array(mask.length);
  const out: Vec2[] = [];
  const stack: number[] = [];
  for (let j = b.j0; j <= b.j1; j++) {
    for (let i = b.i0; i <= b.i1; i++) {
      const start = j * width + i;
      if (!mask[start] || seen[start]) continue;
      seen[start] = 1;
      stack.push(start);
      let n = 0, sx = 0, sy = 0, minX = i, maxX = i, minY = j, maxY = j;
      while (stack.length) {
        const p = stack.pop()!;
        const x = p % width, y = (p - x) / width;
        n++; sx += x + 0.5; sy += y + 0.5;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const qx = x + dx, qy = y + dy;
          if (qx < b.i0 || qx > b.i1 || qy < b.j0 || qy > b.j1) continue;
          const q = qy * width + qx;
          if (mask[q] && !seen[q]) { seen[q] = 1; stack.push(q); }
        }
      }
      if (n >= MARKER_MIN_PIXELS && Math.max(maxX - minX, maxY - minY) + 1 <= MARKER_MAX) out.push({ x: sx / n, y: sy / n });
    }
  }
  return out.sort((p, q) => p.x - q.x || p.y - q.y);
}

export interface ExtractOptions { color: Rgb; tolerance: number; areas: Region[]; mode: ExtractMode; n: number }
export interface ExtractResult { kind: 'splines' | 'points'; parts: Vec2[][] }

/** Points each side the curve mode averages over before fitting (filters pixel steps). */
const CURVE_SMOOTH = 2;

/**
 * Detects the lines (or markers) of `opts.color` inside the union of `opts.areas` (none = the whole image): curve mode gives each line's
 * spline controls, raw mode `n` points along each line, marker mode one part of marker centres.
 */
export function extract(img: RgbaImage, opts: ExtractOptions): ExtractResult {
  const { inside, bounds } = regionMask(opts.areas, img.width, img.height);
  if (!bounds) return { kind: opts.mode === 'curve' ? 'splines' : 'points', parts: [] };
  const { mask } = maskInArea(img, opts.color, opts.tolerance, bounds, inside);
  if (opts.mode === 'markers') {
    const pts = findMarkers(mask, img.width, img.height, bounds);
    return { kind: 'points', parts: pts.length ? [pts] : [] };
  }
  const chains = traceChains(mask, img.width, img.height, bounds);
  if (opts.mode === 'raw') return { kind: 'points', parts: chains.map(c => resampleArc(c, opts.n)) };
  return { kind: 'splines', parts: chains.map(c => fitSpline(smooth(c, CURVE_SMOOTH))).filter(c => c.length >= 2) };
}
