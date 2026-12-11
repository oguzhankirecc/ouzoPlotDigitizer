import { vertexRefs, refExists, sameRef } from '../core/vertices';
import type { PointRef, Project, Series } from '../core/types';

export interface PartKey { seriesId: string; partId: string }
export interface Selection { parts: PartKey[]; vertices: PointRef[] }

export const EMPTY_SELECTION: Selection = { parts: [], vertices: [] };

const samePart = (a: PartKey, b: PartKey) => a.seriesId === b.seriesId && a.partId === b.partId;
const editable = (p: Project, seriesId: string): Series | undefined =>
  p.series.find(s => s.id === seriesId && s.visible && !s.locked);
const partExists = (p: Project, k: PartKey) => !!editable(p, k.seriesId)?.parts.some(q => q.id === k.partId && !q.hidden);

/** Drops what no longer exists or sits in a hidden or locked series. */
export function pruneSelection(p: Project, sel: Selection): Selection {
  const parts = sel.parts.filter(k => partExists(p, k));
  const vertices = sel.vertices.filter(r => partExists(p, r) && refExists(p, r));
  if (parts.length === sel.parts.length && vertices.length === sel.vertices.length) return sel;
  return { parts, vertices };
}

export function combineSelection(cur: Selection, next: Selection, mode: 'replace' | 'toggle' | 'add'): Selection {
  if (mode === 'replace') return next;
  const parts = [...cur.parts];
  const vertices = [...cur.vertices];
  for (const k of next.parts) {
    const i = parts.findIndex(q => samePart(q, k));
    if (i < 0) parts.push(k); else if (mode === 'toggle') parts.splice(i, 1);
  }
  for (const r of next.vertices) {
    const i = vertices.findIndex(q => sameRef(q, r));
    if (i < 0) vertices.push(r); else if (mode === 'toggle') vertices.splice(i, 1);
  }
  return { parts, vertices };
}

/** Every vertex the selection moves: selected vertices plus all vertices of selected parts. */
export function selectionRefs(p: Project, sel: Selection): PointRef[] {
  const s = pruneSelection(p, sel);
  const out: PointRef[] = [...s.vertices];
  for (const k of s.parts) {
    const part = p.series.find(q => q.id === k.seriesId)!.parts.find(q => q.id === k.partId)!;
    for (const r of vertexRefs(k.seriesId, part)) if (!out.some(q => sameRef(q, r))) out.push(r);
  }
  return out;
}

/** Parts touched by the selection: selected parts and the parts of selected vertices. */
export function selectionParts(sel: Selection): PartKey[] {
  const out: PartKey[] = [];
  for (const k of [...sel.parts, ...sel.vertices.map(r => ({ seriesId: r.seriesId, partId: r.partId }))]) {
    if (!out.some(q => samePart(q, k))) out.push(k);
  }
  return out;
}

export function isEmptySelection(sel: Selection): boolean {
  return sel.parts.length === 0 && sel.vertices.length === 0;
}
