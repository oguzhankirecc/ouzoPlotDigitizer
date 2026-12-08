import { endTangents } from '../core/joints';
import { splineToPolyline } from '../core/spline';
import type { Part, PointRef, Project, Series, Vec2 } from '../core/types';
import { vertexPosition, vertexRefs } from '../core/vertices';
import type { PartKey } from '../state/selection';
import { imageToScreen, type Viewport } from './viewport';

/** Pick radii in CSS pixels. */
export const VERTEX_HIT = 8;
export const BODY_HIT = 6;

export type Hit = { kind: 'vertex'; ref: PointRef } | { kind: 'part'; key: PartKey } | null;

const editableSeries = (p: Project): Series[] => p.series.filter(s => s.visible && !s.locked);

/** The drawn shape of a line or spline in image pixels; empty for points parts. */
export function partPolyline(series: Series, part: Part): Vec2[] {
  if (part.type === 'line') return part.ends;
  if (part.type === 'spline') return part.controls.length < 2 ? [] : splineToPolyline(part.controls, endTangents(series, part.id));
  return [];
}

function segmentDistance(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/**
 * What is under a screen point: the nearest vertex within VERTEX_HIT, else the nearest line or
 * curve body within BODY_HIT. Hidden and locked series are skipped; on a tie the later-drawn wins.
 */
export function hitTest(p: Project, v: Viewport, screen: Vec2): Hit {
  const series = editableSeries(p);
  let best: Hit = null;
  let bestD = Infinity;
  for (const s of series) {
    for (const part of s.parts) {
      for (const ref of vertexRefs(s.id, part)) {
        const q = imageToScreen(v, vertexPosition(p, ref)!);
        const d = Math.hypot(q.x - screen.x, q.y - screen.y);
        if (d <= VERTEX_HIT && d <= bestD) { best = { kind: 'vertex', ref }; bestD = d; }
      }
    }
  }
  if (best) return best;
  for (const s of series) {
    for (const part of s.parts) {
      const poly = partPolyline(s, part).map(q => imageToScreen(v, q));
      for (let i = 1; i < poly.length; i++) {
        const d = segmentDistance(screen, poly[i - 1], poly[i]);
        if (d <= BODY_HIT && d <= bestD) { best = { kind: 'part', key: { seriesId: s.id, partId: part.id } }; bestD = d; }
      }
    }
  }
  return best;
}

/** Vertices of visible, unlocked series inside the screen rectangle spanned by a and b. */
export function verticesInBox(p: Project, v: Viewport, a: Vec2, b: Vec2): PointRef[] {
  const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
  const out: PointRef[] = [];
  for (const s of editableSeries(p)) {
    for (const part of s.parts) {
      for (const ref of vertexRefs(s.id, part)) {
        const q = imageToScreen(v, vertexPosition(p, ref)!);
        if (q.x >= x0 && q.x <= x1 && q.y >= y0 && q.y <= y1) out.push(ref);
      }
    }
  }
  return out;
}
