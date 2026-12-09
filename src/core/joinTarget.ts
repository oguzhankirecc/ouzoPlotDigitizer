import { canJoin, jointAt, partEnd } from './joints';
import type { EndName, EndRef, PointRef, Project } from './types';
import { vertexPosition } from './vertices';

/** The line end or spline end control a vertex ref sits on, if it sits on one. */
function endName(p: Project, ref: PointRef): EndName | null {
  const part = p.series.find(s => s.id === ref.seriesId)?.parts.find(q => q.id === ref.partId);
  if (!part) return null;
  if (part.type === 'line' && ref.kind === 'end') return ref.index === 0 ? 'start' : 'end';
  if (part.type === 'spline' && ref.kind === 'control') {
    if (ref.index === 0) return 'start';
    if (ref.index === part.controls.length - 1) return 'end';
  }
  return null;
}

/**
 * Where a dragged end would join: the nearest free end of another part of the same series within
 * `tol` image pixels. `moving` is the dragged end, `target` the end it snaps onto.
 */
export function findJoinTarget(
  p: Project, ref: PointRef, tol: number,
): { target: EndRef; moving: EndRef } | null {
  const end = endName(p, ref);
  const series = p.series.find(s => s.id === ref.seriesId);
  const pos = vertexPosition(p, ref);
  if (!end || !series || !pos) return null;
  const moving: EndRef = [ref.partId, end];
  let best: { target: EndRef; d: number } | null = null;
  for (const part of series.parts) {
    if (part.type === 'points' || part.id === ref.partId) continue;
    for (const e of ['start', 'end'] as const) {
      const target: EndRef = [part.id, e];
      if (!canJoin(series, target, moving, 'corner') || jointAt(series, target)) continue;
      const q = partEnd(part, e);
      const d = Math.hypot(q.x - pos.x, q.y - pos.y);
      if (d <= tol && (!best || d <= best.d)) best = { target, d };
    }
  }
  return best && { target: best.target, moving };
}
