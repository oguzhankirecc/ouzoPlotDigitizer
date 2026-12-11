import { splineToPolyline } from './spline';
import type { Vec2 } from './types';

export interface HugOptions {
  /** Largest allowed gap between the curve and the line, image px. */
  maxDeviation?: number;
  /** Refinement rounds; each may add one control per span. */
  rounds?: number;
  /** No controls are added past this count. */
  maxControls?: number;
  /** Spans shorter than this (image px) are not split. */
  minSpan?: number;
  /** How far (image px) a control looks for the line; a span's midpoint looks up to half the span further. */
  reach?: number;
}

const SAMPLES = 16;
const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Makes a spline follow a line in the image: each control goes onto the line (`snap` gives the line
 * point within `reach` px, or null when there is none), then, while the curve's midpoint of a span is
 * more than `maxDeviation` px off the line, the line point there becomes a new control. A long span
 * may bulge far from the line, so its midpoint looks up to half the span away.
 */
export function hugLine(controls: Vec2[], snap: (p: Vec2, reach: number) => Vec2 | null, opts: HugOptions = {}): Vec2[] {
  const reach = opts.reach ?? 10;
  const maxDev = opts.maxDeviation ?? 1;
  const rounds = opts.rounds ?? 4;
  const maxControls = opts.maxControls ?? 200;
  const minSpan = opts.minSpan ?? 4;
  let c = controls.map(p => snap(p, reach) ?? p);
  if (c.length < 2) return c;
  for (let round = 0; round < rounds; round++) {
    const poly = splineToPolyline(c, { samplesPerSegment: SAMPLES });
    const next: Vec2[] = [c[0]];
    let added = 0;
    for (let i = 0; i < c.length - 1; i++) {
      if (c.length + added < maxControls && dist(c[i], c[i + 1]) >= minSpan) {
        const mid = poly[i * SAMPLES + SAMPLES / 2];
        const q = snap(mid, Math.max(reach, dist(c[i], c[i + 1]) / 2));
        if (q && dist(q, mid) > maxDev && dist(q, c[i]) > 1 && dist(q, c[i + 1]) > 1) { next.push(q); added++; }
      }
      next.push(c[i + 1]);
    }
    c = next;
    if (added === 0) break;
  }
  return c;
}
