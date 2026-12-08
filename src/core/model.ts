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

/** Data points of a part in pixel space, in the part's own direction. */
export function partSamples(series: Series, partId: string): Vec2[] {
  const part = findPart(series, partId);
  if (part.type === 'points') return part.points;
  if (part.detached) return part.detached;
  if (part.type === 'line') return sampleByArcLength(part.ends, part.n);
  if (part.controls.length === 0) return [];
  return sampleByArcLength(splineToPolyline(part.controls, endTangents(series, partId)), part.n);
}
