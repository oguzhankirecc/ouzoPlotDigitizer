import type { Vec2 } from './types';

export const FREEHAND_MIN_CONTROLS = 3;
export const FREEHAND_MAX_CONTROLS = 40;
export const DEFAULT_SMOOTHING = 75;

/** Upper bound of control points for a smoothing level 0–100 (0 = most points, 100 = fewest). */
export function controlCountFor(smoothing: number): number {
  const s = Number.isFinite(smoothing) ? Math.min(100, Math.max(0, smoothing)) : DEFAULT_SMOOTHING;
  return Math.round(FREEHAND_MAX_CONTROLS - (FREEHAND_MAX_CONTROLS - FREEHAND_MIN_CONTROLS) * s / 100);
}

export function strokeLength(points: Vec2[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return total;
}

function segmentDistance(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Deviations below this are floating-point noise on a straight stretch. */
const EPS = 1e-9;

interface Span { lo: number; hi: number; at: number; dev: number }

/** The point strictly between lo and hi that strays furthest from the chord lo–hi. */
function widest(pts: Vec2[], lo: number, hi: number): Span {
  let at = -1, dev = 0;
  for (let i = lo + 1; i < hi; i++) {
    const d = segmentDistance(pts[i], pts[lo], pts[hi]);
    if (d > dev) { dev = d; at = i; }
  }
  return { lo, hi, at, dev };
}

/**
 * Reduces a hand-drawn stroke to at most `count` of its own points: the ends, then repeatedly the
 * point that strays furthest from the line through its neighbours (Ramer–Douglas–Peucker order).
 * Fewer come back when the stroke is already straight enough. Fewer than two distinct points → [].
 */
export function fitControls(stroke: Vec2[], count: number): Vec2[] {
  const pts = stroke.filter((p, i) => i === 0 || p.x !== stroke[i - 1].x || p.y !== stroke[i - 1].y);
  if (pts.length < 2) return [];
  const limit = Math.min(pts.length, Math.max(2, Math.floor(count)));
  const picked = [0, pts.length - 1];
  const spans: Span[] = [widest(pts, 0, pts.length - 1)];
  while (picked.length < limit) {
    let best = -1;
    for (let i = 0; i < spans.length; i++) if (spans[i].dev > EPS && (best < 0 || spans[i].dev > spans[best].dev)) best = i;
    if (best < 0) break;
    const s = spans.splice(best, 1)[0];
    picked.push(s.at);
    spans.push(widest(pts, s.lo, s.at), widest(pts, s.at, s.hi));
  }
  return picked.sort((a, b) => a - b).map(i => ({ ...pts[i] }));
}
