import type { EndName, EndRef, Joint, JointKind, LinePart, Part, Series, SplinePart, Vec2 } from './types';

export class JointError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'JointError';
  }
}

type Shape = LinePart | SplinePart;

const unit = (v: Vec2): Vec2 => {
  const l = Math.hypot(v.x, v.y);
  return l === 0 ? { x: 0, y: 0 } : { x: v.x / l, y: v.y / l };
};
const isZero = (v: Vec2) => v.x === 0 && v.y === 0;
const sameRef = (a: EndRef, b: EndRef) => a[0] === b[0] && a[1] === b[1];

function vertices(part: Shape): Vec2[] {
  return part.type === 'line' ? part.ends : part.controls;
}

export function partEnd(part: Shape, end: EndName): Vec2 {
  const v = vertices(part);
  return end === 'start' ? v[0] : v[v.length - 1];
}

/** Unit vector pointing out of the part at the given end, from the neighbouring vertex. */
export function outward(part: Shape, end: EndName): Vec2 {
  const v = vertices(part);
  if (v.length < 2) return { x: 0, y: 0 };
  const [tip, prev] = end === 'start' ? [v[0], v[1]] : [v[v.length - 1], v[v.length - 2]];
  return unit({ x: tip.x - prev.x, y: tip.y - prev.y });
}

export function jointAt(series: Series, ref: EndRef): Joint | undefined {
  return series.joints.find(j => sameRef(j.a, ref) || sameRef(j.b, ref));
}

/** The other end of the joint at `ref`, if any. */
export function partnerOf(series: Series, ref: EndRef): { joint: Joint; other: EndRef } | undefined {
  const joint = jointAt(series, ref);
  if (!joint) return undefined;
  return { joint, other: sameRef(joint.a, ref) ? joint.b : joint.a };
}

function shapeById(series: Series, id: string): Shape | undefined {
  const p: Part | undefined = series.parts.find(q => q.id === id);
  return p && p.type !== 'points' ? p : undefined;
}

export function isJointKindAllowed(series: Series, a: EndRef, b: EndRef, kind: JointKind): boolean {
  const pa = shapeById(series, a[0]);
  const pb = shapeById(series, b[0]);
  if (!pa || !pb) return false;
  return !(kind === 'tangent' && pa.type === 'line' && pb.type === 'line');
}

export function canJoin(series: Series, a: EndRef, b: EndRef, kind: JointKind): boolean {
  if (a[0] === b[0]) return false;
  const pa = shapeById(series, a[0]);
  const pb = shapeById(series, b[0]);
  if (!pa || !pb) return false;
  if (pa.detached || pb.detached) return false;
  if (jointAt(series, a) || jointAt(series, b)) return false;
  return isJointKindAllowed(series, a, b, kind);
}

/**
 * Forced travel directions for a spline's ends that sit on tangent joints.
 * Line + spline: the line is rigid and the spline follows it.
 * Spline + spline: both share the average direction.
 */
export function endTangents(series: Series, partId: string): { startTangent?: Vec2; endTangent?: Vec2 } {
  const self = shapeById(series, partId);
  const result: { startTangent?: Vec2; endTangent?: Vec2 } = {};
  if (!self || self.type !== 'spline') return result;
  for (const end of ['start', 'end'] as const) {
    const link = partnerOf(series, [partId, end]);
    if (!link || link.joint.kind !== 'tangent') continue;
    const other = shapeById(series, link.other[0]);
    if (!other) continue;
    const otherOut = outward(other, link.other[1]);
    const target = other.type === 'line'
      ? { x: -otherOut.x, y: -otherOut.y }
      : unit({ x: outward(self, end).x - otherOut.x, y: outward(self, end).y - otherOut.y });
    if (isZero(target)) continue;
    if (end === 'start') result.startTangent = { x: -target.x, y: -target.y };
    else result.endTangent = target;
  }
  return result;
}
