import { newId } from './ids';
import { endTangents } from './joints';
import { sampleByArcLength } from './sampling';
import { splineToPolyline } from './spline';
import type { LinePart, Part, PointsPart, Project, Series, SplinePart, Vec2 } from './types';

export function createProject(): Project {
  return { image: null, calibration: null, series: [], export: { decimal: '.', digits: 6, layout: 'wide' } };
}

export function createSeries(name: string, color: string): Series {
  return { id: newId(), name, color, visible: true, locked: false, order: 'x', parts: [], joints: [] };
}

export function lineOf(a: Vec2, b: Vec2, n = 10): LinePart {
  return { id: newId(), type: 'line', ends: [{ ...a }, { ...b }], n, detached: null };
}

export function splineOf(controls: Vec2[], n = 20): SplinePart {
  return { id: newId(), type: 'spline', controls: controls.map(c => ({ ...c })), n, detached: null };
}

export function pointsOf(points: Vec2[]): PointsPart {
  return { id: newId(), type: 'points', points: points.map(p => ({ ...p })) };
}

export function findPart(series: Series, partId: string): Part {
  const part = series.parts.find(p => p.id === partId);
  if (!part) throw new Error(`part ${partId} not found in series ${series.id}`);
  return part;
}

/**
 * Computed shapes per part. Commands are pure, so a series and a part that are the same objects
 * have the same controls, N and joints: their results can be reused. The returned arrays are shared;
 * callers must not change them.
 */
const shapes = new WeakMap<Series, WeakMap<Part, { polyline?: Vec2[]; samples?: Vec2[] }>>();
function shapeEntry(series: Series, part: Part): { polyline?: Vec2[]; samples?: Vec2[] } {
  let bySeries = shapes.get(series);
  if (!bySeries) { bySeries = new WeakMap(); shapes.set(series, bySeries); }
  let e = bySeries.get(part);
  if (!e) { e = {}; bySeries.set(part, e); }
  return e;
}

/** The drawn shape of a line or spline in image pixels; empty for points parts. Shared array: do not change. */
export function partPolyline(series: Series, part: Part): Vec2[] {
  if (part.type === 'line') return part.ends;
  if (part.type === 'points') return [];
  const e = shapeEntry(series, part);
  e.polyline ??= part.controls.length < 2 ? [] : splineToPolyline(part.controls, endTangents(series, part.id));
  return e.polyline;
}

/** Data points of a part in pixel space, in the part's own direction. Shared array: do not change. */
export function partSamples(series: Series, partId: string): Vec2[] {
  const part = findPart(series, partId);
  if (part.type === 'points') return part.points;
  if (part.detached) return part.detached;
  const e = shapeEntry(series, part);
  if (!e.samples) {
    if (part.type === 'line') e.samples = sampleByArcLength(part.ends, part.n);
    else if (part.controls.length === 0) e.samples = [];
    else {
      const poly = part.controls.length < 2 ? splineToPolyline(part.controls) : partPolyline(series, part);
      e.samples = sampleByArcLength(poly, part.n);
    }
  }
  return e.samples;
}
