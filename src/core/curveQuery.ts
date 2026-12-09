import { endTangents } from './joints';
import { findPart } from './model';
import { splineToPolyline } from './spline';
import type { Series, Vec2 } from './types';

/** Samples per control interval in `splineToPolyline`'s default output. */
const SAMPLES_PER_SEGMENT = 32;

/**
 * The point of a spline part closest to `p`. `index` is the control interval it falls in
 * (0 … controls.length − 2), so a new control belongs after control `index`.
 * Null when the part is not a spline with at least two controls.
 */
export function nearestOnSpline(
  series: Series, partId: string, p: Vec2,
): { index: number; point: Vec2; distance: number } | null {
  const part = findPart(series, partId);
  if (part.type !== 'spline' || part.controls.length < 2) return null;
  const poly = splineToPolyline(part.controls, endTangents(series, partId));
  let best: { index: number; point: Vec2; distance: number } | null = null;
  for (let i = 1; i < poly.length; i++) {
    const a = poly[i - 1], b = poly[i];
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
    const point = { x: a.x + t * dx, y: a.y + t * dy };
    const distance = Math.hypot(p.x - point.x, p.y - point.y);
    if (!best || distance < best.distance) {
      best = { index: Math.min(Math.floor((i - 1) / SAMPLES_PER_SEGMENT), part.controls.length - 2), point, distance };
    }
  }
  return best;
}
