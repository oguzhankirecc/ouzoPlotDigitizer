import type { Project } from './types';

export const HISTORY_LIMIT = 200;

export interface History { past: Project[]; present: Project; future: Project[] }

export function createHistory(p: Project): History {
  return { past: [], present: p, future: [] };
}

/** Applies a command; a command that returns the same project is not recorded. */
export function apply(h: History, fn: (p: Project) => Project): History {
  const next = fn(h.present);
  if (next === h.present) return h;
  const past = [...h.past, h.present];
  if (past.length > HISTORY_LIMIT) past.splice(0, past.length - HISTORY_LIMIT);
  return { past, present: next, future: [] };
}

export const canUndo = (h: History) => h.past.length > 0;
export const canRedo = (h: History) => h.future.length > 0;

export function undo(h: History): History {
  if (!canUndo(h)) return h;
  return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] };
}

export function redo(h: History): History {
  if (!canRedo(h)) return h;
  return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) };
}
