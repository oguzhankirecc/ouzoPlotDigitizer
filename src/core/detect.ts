import { parseHex } from './color';
import type { ExtractMode, Rect, Region, SeriesDetect } from './types';

export const DEFAULT_EXTRACT_N = 20;
export const EXTRACT_N_MIN = 2;
export const EXTRACT_N_MAX = 1000;
export const EXTRACT_MODES: readonly ExtractMode[] = ['curve', 'raw', 'markers'];

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function isValidArea(a: unknown): a is Rect | null {
  return a === null || (isObj(a) && finite(a.x) && finite(a.y) && finite(a.width) && finite(a.height) && a.width > 0 && a.height > 0);
}

const isVec = (v: unknown) => isObj(v) && finite(v.x) && finite(v.y);

export function isValidRegion(r: unknown): r is Region {
  if (!isObj(r)) return false;
  if (r.type === 'rect') return isValidArea({ x: r.x, y: r.y, width: r.width, height: r.height });
  return r.type === 'brush' && finite(r.radius) && r.radius > 0
    && Array.isArray(r.points) && r.points.length > 0 && r.points.every(isVec);
}

/** Old files kept one `area` rectangle (or null); it becomes the one region of `areas`. */
export function migrateDetect(d: unknown): unknown {
  if (!isObj(d) || !('area' in d) || !isValidArea(d.area)) return d;   // an invalid one is left to fail validation
  const { area, ...rest } = d;
  if (rest.areas === undefined && area) rest.areas = [{ type: 'rect', ...area }];
  return rest;
}

/** Whether `d` is a well-formed SeriesDetect (as stored in a project). */
export function isValidDetect(d: unknown): d is SeriesDetect {
  if (!isObj(d) || typeof d.color !== 'string' || !parseHex(d.color)) return false;
  if (!Number.isInteger(d.tolerance) || (d.tolerance as number) < 0 || (d.tolerance as number) > 100) return false;
  if ('area' in d) return false;
  if (d.areas !== undefined && (!Array.isArray(d.areas) || !d.areas.every(isValidRegion))) return false;
  if (d.mode !== undefined && !EXTRACT_MODES.includes(d.mode as ExtractMode)) return false;
  if (d.n !== undefined && (!Number.isInteger(d.n) || (d.n as number) < EXTRACT_N_MIN || (d.n as number) > EXTRACT_N_MAX)) return false;
  if (d.parts !== undefined && (!Array.isArray(d.parts) || !d.parts.every(x => typeof x === 'string'))) return false;
  return true;
}

/** The stored form: lowercase colour, no undefined fields. */
export function normalizeDetect(d: SeriesDetect): SeriesDetect {
  const out: SeriesDetect = { color: d.color.toLowerCase(), tolerance: d.tolerance };
  if (d.areas !== undefined && d.areas.length > 0) out.areas = d.areas.map(copyRegion);
  if (d.mode !== undefined) out.mode = d.mode;
  if (d.n !== undefined) out.n = d.n;
  if (d.parts !== undefined) out.parts = [...d.parts];
  return out;
}

function copyRegion(r: Region): Region {
  return r.type === 'rect'
    ? { type: 'rect', x: r.x, y: r.y, width: r.width, height: r.height }
    : { type: 'brush', radius: r.radius, points: r.points.map(p => ({ x: p.x, y: p.y })) };
}

export function sameDetect(a: SeriesDetect | undefined, b: SeriesDetect): boolean {
  return !!a && JSON.stringify(normalizeDetect(a)) === JSON.stringify(normalizeDetect(b));
}
