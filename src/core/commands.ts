import { createTransform } from './calibration';
import { isValidDetect, normalizeDetect, sameDetect } from './detect';
import { canJoin, isJointKindAllowed, JointError, partnerOf } from './joints';
import { findPart, partSamples } from './model';
import { vertexArray, type VertexKind } from './vertices';
import type {
  AxisCalibration, Calibration, EndName, EndRef, JointKind, Part, PointRef, Project, Series, SeriesDetect, SortOrder, Vec2,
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

/**
 * Adds a series together with the parts an auto extraction found for it, and records their ids in its
 * detect settings (so a later extraction replaces them). One command, so one undo step.
 */
export function addSeriesWithParts(p: Project, s: Series, parts: Part[]): Project {
  if (!s.detect) throw new RangeError('series has no detect settings');
  return { ...p, series: [...p.series, { ...s, parts: [...s.parts, ...parts], detect: { ...s.detect, parts: parts.map(q => q.id) } }] };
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

/** Hides or shows a part; the field is dropped when shown, so untouched parts stay as they were. */
export function setPartHidden(p: Project, seriesId: string, partId: string, hidden: boolean): Project {
  const s = p.series.find(q => q.id === seriesId);
  const part = s?.parts.find(q => q.id === partId);
  if (!part) throw new Error(`part ${partId} not found`);
  if (!!part.hidden === hidden) return p;
  const next = { ...part };
  if (hidden) next.hidden = true; else delete next.hidden;
  return updateSeries(p, seriesId, q => ({ ...q, parts: q.parts.map(x => (x.id === partId ? next : x)) }));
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

/** Name, colour and visibility stay editable while a series is locked. */
export function setSeriesProps(
  p: Project, seriesId: string, props: Partial<Pick<Series, 'name' | 'color' | 'visible'>>,
): Project {
  const s = p.series.find(q => q.id === seriesId);
  if (!s) throw new Error(`series ${seriesId} not found`);
  const changed = (Object.keys(props) as (keyof typeof props)[]).some(k => props[k] !== undefined && props[k] !== s[k]);
  if (!changed) return p;
  return { ...p, series: p.series.map(q => (q.id === seriesId ? { ...q, ...props } : q)) };
}

export function setSeriesLocked(p: Project, seriesId: string, locked: boolean): Project {
  const s = p.series.find(q => q.id === seriesId);
  if (!s) throw new Error(`series ${seriesId} not found`);
  if (s.locked === locked) return p;
  return { ...p, series: p.series.map(q => (q.id === seriesId ? { ...q, locked } : q)) };
}

/**
 * Merges `patch` into the series' colour-detection settings (eyedropper colour, tolerance, auto
 * extraction area, mode, N). Throws RangeError when the result is not valid; the colour and
 * tolerance are needed when the series has no settings yet.
 */
export function setSeriesDetect(p: Project, seriesId: string, patch: Partial<SeriesDetect>): Project {
  const s0 = p.series.find(q => q.id === seriesId);
  const merged = { ...s0?.detect, ...patch };
  if (!isValidDetect(merged)) throw new RangeError(`invalid detect settings ${JSON.stringify(merged)}`);
  return updateSeries(p, seriesId, s => (sameDetect(s.detect, merged) ? s : { ...s, detect: normalizeDetect(merged) }));
}

/**
 * Puts the parts of a new auto extraction in place of the previous one's (those still there, with
 * their joints); parts drawn by hand stay. The series must have detect settings.
 */
export function replaceExtracted(p: Project, seriesId: string, parts: Part[]): Project {
  return updateSeries(p, seriesId, s => {
    if (!s.detect) throw new RangeError(`series ${seriesId} has no detect settings`);
    const old = new Set(s.detect.parts ?? []);
    if (old.size === 0 && parts.length === 0) return s;
    return {
      ...s,
      parts: [...s.parts.filter(q => !old.has(q.id)), ...parts],
      joints: s.joints.filter(j => !old.has(j.a[0]) && !old.has(j.b[0])),
      detect: { ...s.detect, parts: parts.map(q => q.id) },
    };
  });
}

export function deleteSeries(p: Project, seriesId: string): Project {
  if (!p.series.some(q => q.id === seriesId)) return p;
  return { ...p, series: p.series.filter(q => q.id !== seriesId) };
}

export function appendPoint(p: Project, seriesId: string, partId: string, pt: Vec2): Project {
  return updateSeries(p, seriesId, s => {
    const part = findPart(s, partId);
    if (part.type !== 'points') throw new RangeError(`part ${partId} is not a points part`);
    return replacePart(s, { ...part, points: [...part.points, { ...pt }] });
  });
}

/** Replaces all controls of a spline (at least two, all finite); N and joints stay. */
export function replaceControls(p: Project, seriesId: string, partId: string, controls: Vec2[]): Project {
  return updateSeries(p, seriesId, s => {
    const part = findPart(s, partId);
    if (part.type !== 'spline') throw new RangeError(`part ${partId} is not a spline`);
    if (controls.length < 2 || controls.some(c => !Number.isFinite(c.x) || !Number.isFinite(c.y))) {
      throw new RangeError('a spline needs at least two finite controls');
    }
    return replacePart(s, { ...part, controls: controls.map(c => ({ ...c })) });
  });
}

/** Inserts a control into a spline after control `afterIndex`; a duplicate or non-finite point changes nothing. */
export function insertControl(p: Project, seriesId: string, partId: string, afterIndex: number, pt: Vec2): Project {
  return updateSeries(p, seriesId, s => {
    const part = findPart(s, partId);
    if (part.type !== 'spline') throw new RangeError(`part ${partId} is not a spline`);
    if (!Number.isInteger(afterIndex) || afterIndex < 0 || afterIndex > part.controls.length - 2) {
      throw new RangeError(`no control interval #${afterIndex} in part ${partId}`);
    }
    if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return s;
    if ([part.controls[afterIndex], part.controls[afterIndex + 1]].some(c => sameVec(c, pt))) return s;
    const controls = [...part.controls.slice(0, afterIndex + 1), { ...pt }, ...part.controls.slice(afterIndex + 1)];
    return replacePart(s, { ...part, controls });
  });
}

/**
 * Deletes vertices. A point leaves its points part; a control leaves its spline, and a joint on a
 * removed end control goes with it; a detached point leaves the detached list. A part left with
 * no points, fewer than two controls, or a line end selected is deleted whole.
 */
export function deleteVertices(p: Project, refs: PointRef[]): Project {
  const bySeries = new Map<string, PointRef[]>();
  for (const r of refs) bySeries.set(r.seriesId, [...(bySeries.get(r.seriesId) ?? []), r]);
  let out = p;
  for (const [seriesId, list] of bySeries) {
    out = updateSeries(out, seriesId, s => {
      let next = s;
      for (const partId of new Set(list.map(r => r.partId))) {
        const part = next.parts.find(q => q.id === partId);
        if (!part) continue;
        const mine = list.filter(r => r.partId === partId);
        if (part.type === 'line' && mine.some(r => r.kind === 'end')) { next = removePart(next, partId); continue; }
        let updated: Part = part;
        const droppedEnds: EndName[] = [];
        for (const kind of ['point', 'control', 'detached'] as const) {
          const idx = new Set(mine.filter(r => r.kind === kind).map(r => r.index));
          const arr = vertexArray(updated, kind);
          if (!arr || idx.size === 0) continue;
          if (kind === 'control') {
            if (idx.has(0)) droppedEnds.push('start');
            if (idx.has(arr.length - 1)) droppedEnds.push('end');
          }
          updated = withVertexArray(updated, kind, arr.filter((_, i) => !idx.has(i)));
        }
        const empty = (updated.type === 'points' && updated.points.length === 0)
          || (updated.type === 'spline' && updated.controls.length < 2);
        if (empty) { next = removePart(next, partId); continue; }
        next = replacePart(next, updated);
        if (droppedEnds.length > 0) {
          next = { ...next, joints: next.joints.filter(j => !droppedEnds.some(e =>
            (j.a[0] === partId && j.a[1] === e) || (j.b[0] === partId && j.b[1] === e))) };
        }
      }
      return next;
    });
  }
  return out;
}

function removePart(s: Series, partId: string): Series {
  return {
    ...s,
    parts: s.parts.filter(q => q.id !== partId),
    joints: s.joints.filter(j => j.a[0] !== partId && j.b[0] !== partId),
  };
}
