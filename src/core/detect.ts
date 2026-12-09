import { parseHex } from './color';
import type { ExtractMode, Rect, SeriesDetect } from './types';

export const DEFAULT_EXTRACT_N = 20;
export const EXTRACT_N_MIN = 2;
export const EXTRACT_N_MAX = 1000;
export const EXTRACT_MODES: readonly ExtractMode[] = ['curve', 'raw', 'markers'];

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function isValidArea(a: unknown): a is Rect | null {
  return a === null || (isObj(a) && finite(a.x) && finite(a.y) && finite(a.width) && finite(a.height) && a.width > 0 && a.height > 0);
}

/** Whether `d` is a well-formed SeriesDetect (as stored in a project). */
export function isValidDetect(d: unknown): d is SeriesDetect {
  if (!isObj(d) || typeof d.color !== 'string' || !parseHex(d.color)) return false;
  if (!Number.isInteger(d.tolerance) || (d.tolerance as number) < 0 || (d.tolerance as number) > 100) return false;
  if (d.area !== undefined && !isValidArea(d.area)) return false;
  if (d.mode !== undefined && !EXTRACT_MODES.includes(d.mode as ExtractMode)) return false;
  if (d.n !== undefined && (!Number.isInteger(d.n) || (d.n as number) < EXTRACT_N_MIN || (d.n as number) > EXTRACT_N_MAX)) return false;
  if (d.parts !== undefined && (!Array.isArray(d.parts) || !d.parts.every(x => typeof x === 'string'))) return false;
  return true;
}

/** The stored form: lowercase colour, no undefined fields. */
export function normalizeDetect(d: SeriesDetect): SeriesDetect {
  const out: SeriesDetect = { color: d.color.toLowerCase(), tolerance: d.tolerance };
  if (d.area !== undefined) out.area = d.area && { x: d.area.x, y: d.area.y, width: d.area.width, height: d.area.height };
  if (d.mode !== undefined) out.mode = d.mode;
  if (d.n !== undefined) out.n = d.n;
  if (d.parts !== undefined) out.parts = [...d.parts];
  return out;
}

export function sameDetect(a: SeriesDetect | undefined, b: SeriesDetect): boolean {
  return !!a && JSON.stringify(normalizeDetect(a)) === JSON.stringify(normalizeDetect(b));
}
