import type { Part, PointRef, Project, Vec2 } from './types';

export type VertexKind = PointRef['kind'];

/** The array a vertex kind lives in, for parts that have it. */
export function vertexArray(part: Part, kind: VertexKind): Vec2[] | undefined {
  if (kind === 'detached') return part.type === 'points' ? undefined : part.detached ?? undefined;
  if (kind === 'end') return part.type === 'line' ? part.ends : undefined;
  if (kind === 'control') return part.type === 'spline' ? part.controls : undefined;
  return part.type === 'points' ? part.points : undefined;
}

/** Every editable vertex of a part: line ends, spline controls, points, and detached points. */
export function vertexRefs(seriesId: string, part: Part): PointRef[] {
  const refs = (kind: VertexKind, arr: Vec2[] | null | undefined): PointRef[] =>
    (arr ?? []).map((_, index) => ({ seriesId, partId: part.id, kind, index }) as PointRef);
  if (part.type === 'points') return refs('point', part.points);
  const shape = part.type === 'line' ? refs('end', part.ends) : refs('control', part.controls);
  return [...shape, ...refs('detached', part.detached)];
}

export function vertexPosition(p: Project, ref: PointRef): Vec2 | null {
  const part = p.series.find(s => s.id === ref.seriesId)?.parts.find(q => q.id === ref.partId);
  return (part && vertexArray(part, ref.kind)?.[ref.index]) ?? null;
}

export function refExists(p: Project, ref: PointRef): boolean {
  return vertexPosition(p, ref) !== null;
}

export function sameRef(a: PointRef, b: PointRef): boolean {
  return a.seriesId === b.seriesId && a.partId === b.partId && a.kind === b.kind && a.index === b.index;
}
