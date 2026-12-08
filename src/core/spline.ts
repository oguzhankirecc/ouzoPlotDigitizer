import type { Vec2 } from './types';

export interface SplineOptions {
  /** Forced direction of travel at the first control point. */
  startTangent?: Vec2;
  /** Forced direction of travel at the last control point. */
  endTangent?: Vec2;
  samplesPerSegment?: number;
}

const ALPHA = 0.5; // centripetal
const MIN_KNOT = 1e-6;

const dist = (a: Vec2, b: Vec2) => Math.hypot(b.x - a.x, b.y - a.y);
const same = (a: Vec2, b: Vec2) => a.x === b.x && a.y === b.y;
const lerp = (a: Vec2, b: Vec2, w0: number, w1: number): Vec2 => ({ x: a.x * w0 + b.x * w1, y: a.y * w0 + b.y * w1 });
const unit = (v: Vec2): Vec2 => {
  const l = Math.hypot(v.x, v.y);
  return l === 0 ? { x: 0, y: 0 } : { x: v.x / l, y: v.y / l };
};

/** Centripetal Catmull-Rom point between p1 and p2 at u ∈ [0, 1] (Barry–Goldman). */
function crPoint(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, u: number): Vec2 {
  const t0 = 0;
  const t1 = t0 + Math.max(dist(p0, p1) ** ALPHA, MIN_KNOT);
  const t2 = t1 + Math.max(dist(p1, p2) ** ALPHA, MIN_KNOT);
  const t3 = t2 + Math.max(dist(p2, p3) ** ALPHA, MIN_KNOT);
  const t = t1 + u * (t2 - t1);
  const a1 = lerp(p0, p1, (t1 - t) / (t1 - t0), (t - t0) / (t1 - t0));
  const a2 = lerp(p1, p2, (t2 - t) / (t2 - t1), (t - t1) / (t2 - t1));
  const a3 = lerp(p2, p3, (t3 - t) / (t3 - t2), (t - t2) / (t3 - t2));
  const b1 = lerp(a1, a2, (t2 - t) / (t2 - t0), (t - t0) / (t2 - t0));
  const b2 = lerp(a2, a3, (t3 - t) / (t3 - t1), (t - t1) / (t3 - t1));
  return lerp(b1, b2, (t2 - t) / (t2 - t1), (t - t1) / (t2 - t1));
}

/** Cubic Hermite point between p1 and p2 with end tangents m1, m2. */
function hermitePoint(p1: Vec2, m1: Vec2, p2: Vec2, m2: Vec2, s: number): Vec2 {
  const s2 = s * s;
  const s3 = s2 * s;
  const h00 = 2 * s3 - 3 * s2 + 1;
  const h10 = s3 - 2 * s2 + s;
  const h01 = -2 * s3 + 3 * s2;
  const h11 = s3 - s2;
  return {
    x: h00 * p1.x + h10 * m1.x + h01 * p2.x + h11 * m2.x,
    y: h00 * p1.y + h10 * m1.y + h01 * p2.y + h11 * m2.y,
  };
}

/**
 * Dense polyline through the control points (centripetal Catmull-Rom).
 * Control point i lands exactly at index i·samplesPerSegment.
 * An end with a forced tangent is drawn as a cubic Hermite segment so the
 * direction there is exactly the given one.
 */
export function splineToPolyline(controls: Vec2[], opts: SplineOptions = {}): Vec2[] {
  const S = opts.samplesPerSegment ?? 32;
  const c = controls;
  if (c.length <= 1) return c.map(p => ({ ...p }));
  const last = c.length - 1;

  // Neighbour of segment i at each side; phantom points by reflection.
  const before = (i: number) => (i > 0 ? c[i - 1] : lerp(c[0], c[1], 2, -1));
  const after = (i: number) => (i + 2 <= last ? c[i + 2] : lerp(c[last], c[last - 1], 2, -1));
  const crAt = (i: number, u: number) => crPoint(before(i), c[i], c[i + 1], after(i), u);

  // Travel direction of the (unforced) spline at control point k, scaled to `len`.
  const naturalTangent = (k: number, segLen: number): Vec2 => {
    let d: Vec2;
    if (k < last && !same(c[k], c[k + 1])) d = { x: crAt(k, 1e-4).x - c[k].x, y: crAt(k, 1e-4).y - c[k].y };
    else if (k > 0 && !same(c[k - 1], c[k])) d = { x: c[k].x - crAt(k - 1, 1 - 1e-4).x, y: c[k].y - crAt(k - 1, 1 - 1e-4).y };
    else d = { x: 0, y: 0 };
    const u = unit(d);
    return { x: u.x * segLen, y: u.y * segLen };
  };

  const out: Vec2[] = [];
  for (let i = 0; i < last; i++) {
    const p1 = c[i];
    const p2 = c[i + 1];
    const forceStart = i === 0 && opts.startTangent !== undefined;
    const forceEnd = i === last - 1 && opts.endTangent !== undefined;
    const L = dist(p1, p2);
    out.push({ ...p1 });
    for (let j = 1; j < S; j++) {
      const u = j / S;
      if (same(p1, p2)) {
        out.push({ ...p1 });
      } else if (forceStart || forceEnd) {
        const chord = { x: p2.x - p1.x, y: p2.y - p1.y };
        const m1 = forceStart
          ? (() => { const t = unit(opts.startTangent!); return { x: t.x * L, y: t.y * L }; })()
          : i > 0 ? naturalTangent(i, L) : chord;
        const m2 = forceEnd
          ? (() => { const t = unit(opts.endTangent!); return { x: t.x * L, y: t.y * L }; })()
          : i + 1 < last ? naturalTangent(i + 1, L) : chord;
        out.push(hermitePoint(p1, m1, p2, m2, u));
      } else {
        out.push(crAt(i, u));
      }
    }
  }
  out.push({ ...c[last] });
  return out;
}
