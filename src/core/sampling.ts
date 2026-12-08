import type { Vec2 } from './types';

export function polylineLength(poly: Vec2[]): number {
  let total = 0;
  for (let i = 1; i < poly.length; i++) {
    total += Math.hypot(poly[i].x - poly[i - 1].x, poly[i].y - poly[i - 1].y);
  }
  return total;
}

/**
 * Returns exactly `n` points spread along the polyline at equal arc-length
 * steps. The first and last points are the polyline's ends.
 */
export function sampleByArcLength(poly: Vec2[], n: number): Vec2[] {
  if (!Number.isInteger(n) || n < 2) throw new RangeError(`n must be an integer ≥ 2, got ${n}`);
  if (poly.length === 0) throw new RangeError('polyline is empty');
  const cum = [0];
  for (let i = 1; i < poly.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(poly[i].x - poly[i - 1].x, poly[i].y - poly[i - 1].y));
  }
  const total = cum[cum.length - 1];
  const first = poly[0];
  const last = poly[poly.length - 1];
  if (total === 0) return Array.from({ length: n }, () => ({ ...first }));

  const out: Vec2[] = [{ ...first }];
  let seg = 0;
  for (let k = 1; k < n - 1; k++) {
    const target = (k * total) / (n - 1);
    while (seg < cum.length - 2 && cum[seg + 1] < target) seg++;
    const a = poly[seg];
    const b = poly[seg + 1];
    const segLen = cum[seg + 1] - cum[seg];
    const t = segLen === 0 ? 0 : (target - cum[seg]) / segLen;
    out.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
  }
  out.push({ ...last });
  return out;
}
