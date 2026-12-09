import { type Rgb, type RgbaImage } from './color';
import type { Rect, Vec2 } from './types';

const MAX_DIST = 255 * Math.sqrt(3);

/** Integer pixel bounds (inclusive) of `area` within the image, or null when they do not overlap. */
export function areaBounds(area: Rect | null, width: number, height: number): { i0: number; i1: number; j0: number; j1: number } | null {
  const a = area ?? { x: 0, y: 0, width, height };
  const i0 = Math.max(0, Math.floor(a.x)), i1 = Math.min(width - 1, Math.ceil(a.x + a.width) - 1);
  const j0 = Math.max(0, Math.floor(a.y)), j1 = Math.min(height - 1, Math.ceil(a.y + a.height) - 1);
  return i0 > i1 || j0 > j1 ? null : { i0, i1, j0, j1 };
}

/** 1 for pixels within `tolerance` of `target` inside `area` (null = the whole image). */
export function maskInArea(img: RgbaImage, target: Rgb, tolerance: number, area: Rect | null): { mask: Uint8Array; count: number } {
  const mask = new Uint8Array(img.width * img.height);
  const b = areaBounds(area, img.width, img.height);
  if (!b) return { mask, count: 0 };
  const t2 = ((tolerance / 100) * MAX_DIST) ** 2;
  const d = img.data;
  let count = 0;
  for (let j = b.j0; j <= b.j1; j++) {
    for (let i = b.i0; i <= b.i1; i++) {
      const p = j * img.width + i, k = p * 4;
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
