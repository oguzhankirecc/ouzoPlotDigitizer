import { createTransform } from './calibration';
import { canJoin, isJointKindAllowed, JointError, partnerOf } from './joints';
import { findPart, partSamples } from './model';
import type {
  AxisCalibration, Calibration, EndName, EndRef, JointKind, Part, PointRef, Project, Series, SortOrder, Vec2,
} from './types';

// All commands are pure: they return a new Project, or the same reference when
// nothing changes (including any edit to a locked series).

function updateSeries(p: Project, seriesId: string, fn: (s: Series) => Series): Project {
  const idx = p.series.findIndex(s => s.id === seriesId);
  if (idx < 0) throw new Error(`series ${seriesId} not found`);
  const s = p.series[idx];
  if (s.locked) return p;
  const next = fn(s);
  if (next === s) return p;
  const series = p.series.slice();
  series[idx] = next;
  return { ...p, series };
}

function replacePart(s: Series, part: Part): Series {
  return { ...s, parts: s.parts.map(q => (q.id === part.id ? part : q)) };
}

type VertexKind = PointRef['kind'];
interface Vertex { partId: string; kind: VertexKind; index: number }

const key = (v: Vertex) => `${v.partId}|${v.kind === 'detached' ? 'd' : 'v'}|${v.index}`;

/** The end of a part that a vertex sits on, if it is a line end or a spline end control. */
function endOf(part: Part, v: Vertex): EndName | undefined {
  if (part.type === 'line' && v.kind === 'end') return v.index === 0 ? 'start' : 'end';
  if (part.type === 'spline' && v.kind === 'control') {
    if (v.index === 0) return 'start';
    if (v.index === part.controls.length - 1) return 'end';
  }
  return undefined;
}

function vertexAtEnd(part: Part, end: EndName): Vertex | undefined {
  if (part.type === 'line') return { partId: part.id, kind: 'end', index: end === 'start' ? 0 : 1 };
  if (part.type === 'spline') return { partId: part.id, kind: 'control', index: end === 'start' ? 0 : part.controls.length - 1 };
  return undefined;
}

function getVertex(part: Part, v: Vertex): Vec2 {
  const arr = vertexArray(part, v.kind);
  const q = arr?.[v.index];
  if (!q) throw new RangeError(`no ${v.kind} #${v.index} in part ${part.id}`);
  return q;
}

function vertexArray(part: Part, kind: VertexKind): Vec2[] | undefined {
  if (kind === 'detached') return part.type === 'points' ? undefined : part.detached ?? undefined;
  if (kind === 'end') return part.type === 'line' ? part.ends : undefined;
  if (kind === 'control') return part.type === 'spline' ? part.controls : undefined;
  return part.type === 'points' ? part.points : undefined;
}

function withVertexArray(part: Part, kind: VertexKind, arr: Vec2[]): Part {
  if (kind === 'detached' && part.type !== 'points') return { ...part, detached: arr };
  if (kind === 'end' && part.type === 'line') return { ...part, ends: [arr[0], arr[1]] };
  if (kind === 'control' && part.type === 'spline') return { ...part, controls: arr };
  if (kind === 'point' && part.type === 'points') return { ...part, points: arr };
  throw new RangeError(`part ${part.id} has no ${kind} vertices`);
}

const isDetached = (part: Part) => part.type !== 'points' && part.detached !== null;

/**
 * Adds the partner vertex of every jointed end; removes duplicates.
 * A joint touching a detached part is locked: neither of its ends moves.
 */
function expandJoints(s: Series, vertices: Vertex[]): Vertex[] {
  const seen = new Map<string, Vertex>();
  const add = (v: Vertex) => { if (!seen.has(key(v))) seen.set(key(v), v); };
  for (const v of vertices) {
    const part = findPart(s, v.partId);
    const end = endOf(part, v);
    const link = end ? partnerOf(s, [v.partId, end]) : undefined;
    if (!link) { add(v); continue; }
    const otherPart = findPart(s, link.other[0]);
    if (isDetached(part) || isDetached(otherPart)) continue;
    add(v);
    const partner = vertexAtEnd(otherPart, link.other[1]);
    if (partner) add(partner);
  }
  return [...seen.values()];
}

function moveInSeries(s: Series, vertices: Vertex[], delta: Vec2): Series {
  let out = s;
  if (delta.x === 0 && delta.y === 0) return s;
  for (const v of expandJoints(s, vertices)) {
    const part = findPart(out, v.partId);
    const arr = vertexArray(part, v.kind);
    if (!arr || !arr[v.index]) throw new RangeError(`no ${v.kind} #${v.index} in part ${part.id}`);
    const next = arr.slice();
    next[v.index] = { x: arr[v.index].x + delta.x, y: arr[v.index].y + delta.y };
    out = replacePart(out, withVertexArray(part, v.kind, next));
  }
  return out;
}

export function addSeries(p: Project, s: Series): Project {
  return { ...p, series: [...p.series, s] };
}

export function addPart(p: Project, seriesId: string, part: Part): Project {
  return updateSeries(p, seriesId, s => ({ ...s, parts: [...s.parts, part] }));
}

export function deletePart(p: Project, seriesId: string, partId: string): Project {
  return updateSeries(p, seriesId, s => ({
    ...s,
    parts: s.parts.filter(q => q.id !== partId),
    joints: s.joints.filter(j => j.a[0] !== partId && j.b[0] !== partId),
  }));
}

export function movePoints(p: Project, refs: PointRef[], delta: Vec2): Project {
  const bySeries = new Map<string, Vertex[]>();
  for (const r of refs) {
    const list = bySeries.get(r.seriesId) ?? [];
    list.push({ partId: r.partId, kind: r.kind, index: r.index });
    bySeries.set(r.seriesId, list);
  }
  let out = p;
  for (const [seriesId, vertices] of bySeries) {
    out = updateSeries(out, seriesId, s => moveInSeries(s, vertices, delta));
  }
  return out;
}

export function setPointPosition(p: Project, ref: PointRef, pos: Vec2): Project {
  const s = p.series.find(q => q.id === ref.seriesId);
  if (!s) throw new Error(`series ${ref.seriesId} not found`);
  const cur = getVertex(findPart(s, ref.partId), ref);
  return movePoints(p, [ref], { x: pos.x - cur.x, y: pos.y - cur.y });
}

export function setN(p: Project, seriesId: string, partId: string, n: number): Project {
  if (!Number.isInteger(n) || n < 2) throw new RangeError(`n must be an integer ≥ 2, got ${n}`);
  return updateSeries(p, seriesId, s => {
    const part = findPart(s, partId);
    if (part.type === 'points' || part.n === n) return s;
    return replacePart(s, { ...part, n });
  });
}

/** Turning detached off discards manual edits to the points; the UI warns first. */
export function setDetached(p: Project, seriesId: string, partId: string, on: boolean): Project {
  return updateSeries(p, seriesId, s => {
    const part = findPart(s, partId);
    if (part.type === 'points' || (part.detached !== null) === on) return s;
    const detached = on ? partSamples(s, partId).map(q => ({ ...q })) : null;
    return replacePart(s, { ...part, detached });
  });
}

export function joinEnds(p: Project, seriesId: string, a: EndRef, b: EndRef, kind: JointKind): Project {
  return updateSeries(p, seriesId, s => {
    if (!canJoin(s, a, b, kind)) throw new JointError(`cannot join ${a.join('.')} and ${b.join('.')} as ${kind}`);
    const va = vertexAtEnd(findPart(s, a[0]), a[1])!;
    const vb = vertexAtEnd(findPart(s, b[0]), b[1])!;
    const pa = getVertex(findPart(s, a[0]), va);
    const pbPart = findPart(s, b[0]);
    const arr = vertexArray(pbPart, vb.kind)!.slice();
    arr[vb.index] = { ...pa };
    const moved = replacePart(s, withVertexArray(pbPart, vb.kind, arr));
    return { ...moved, joints: [...moved.joints, { a, b, kind }] };
  });
}

export function splitJoint(p: Project, seriesId: string, jointIndex: number): Project {
  return updateSeries(p, seriesId, s => {
    if (!s.joints[jointIndex]) throw new RangeError(`no joint #${jointIndex}`);
    return { ...s, joints: s.joints.filter((_, i) => i !== jointIndex) };
  });
}

export function setJointKind(p: Project, seriesId: string, jointIndex: number, kind: JointKind): Project {
  return updateSeries(p, seriesId, s => {
    const j = s.joints[jointIndex];
    if (!j) throw new RangeError(`no joint #${jointIndex}`);
    if (j.kind === kind) return s;
    if (!isJointKindAllowed(s, j.a, j.b, kind)) throw new JointError(`a ${kind} joint is not allowed here`);
    if (isDetached(findPart(s, j.a[0])) || isDetached(findPart(s, j.b[0]))) {
      throw new JointError('this joint is locked because a part has detached points');
    }
    return { ...s, joints: s.joints.map((q, i) => (i === jointIndex ? { ...q, kind } : q)) };
  });
}

export function reversePart(p: Project, seriesId: string, partId: string): Project {
  const flip = (r: EndRef): EndRef => (r[0] === partId ? [r[0], r[1] === 'start' ? 'end' : 'start'] : r);
  return updateSeries(p, seriesId, s => {
    const part = findPart(s, partId);
    let next: Part;
    if (part.type === 'line') next = { ...part, ends: [part.ends[1], part.ends[0]], detached: part.detached ? part.detached.slice().reverse() : null };
    else if (part.type === 'spline') next = { ...part, controls: part.controls.slice().reverse(), detached: part.detached ? part.detached.slice().reverse() : null };
    else next = { ...part, points: part.points.slice().reverse() };
    const out = replacePart(s, next);
    return { ...out, joints: out.joints.map(j => ({ ...j, a: flip(j.a), b: flip(j.b) })) };
  });
}

export function setOrder(p: Project, seriesId: string, order: SortOrder): Project {
  return updateSeries(p, seriesId, s => (s.order === order ? s : { ...s, order }));
}

const sameVec = (a: Vec2, b: Vec2) => a.x === b.x && a.y === b.y;
const sameAxis = (a: AxisCalibration, b: AxisCalibration) =>
  sameVec(a.p1, b.p1) && sameVec(a.p2, b.p2) && a.v1 === b.v1 && a.v2 === b.v2 && a.scale === b.scale;

export function sameCalibration(a: Calibration | null, b: Calibration | null): boolean {
  if (a === null || b === null) return a === b;
  return sameAxis(a.x, b.x) && sameAxis(a.y, b.y);
}

/** Sets or clears the calibration. Throws CalibrationError when `cal` is not usable. */
export function setCalibration(p: Project, cal: Calibration | null): Project {
  if (cal !== null) createTransform(cal);
  if (sameCalibration(p.calibration, cal)) return p;
  return { ...p, calibration: cal };
}
