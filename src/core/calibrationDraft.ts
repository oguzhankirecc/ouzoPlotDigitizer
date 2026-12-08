import { CalibrationError, createTransform } from './calibration';
import type { AxisScale, Calibration, Vec2 } from './types';

/** The four reference points of a calibration, in placement order. */
export type CalSlot = 'x1' | 'x2' | 'y1' | 'y2';
export const CAL_SLOTS: readonly CalSlot[] = ['x1', 'x2', 'y1', 'y2'];

/** A calibration being edited: points may be missing and values are raw text. */
export interface CalDraft {
  points: Record<CalSlot, Vec2 | null>;
  values: Record<CalSlot, string>;
  scale: { x: AxisScale; y: AxisScale };
}

export type CalIssue =
  | { code: 'missingPoint' | 'missingValue' | 'badNumber'; slot: CalSlot }
  | { code: 'logNonPositive' | 'sameValue'; axis: 'x' | 'y' }
  | { code: 'degenerate' };

export function emptyDraft(): CalDraft {
  return {
    points: { x1: null, x2: null, y1: null, y2: null },
    values: { x1: '', x2: '', y1: '', y2: '' },
    scale: { x: 'linear', y: 'linear' },
  };
}

export function draftFromCalibration(cal: Calibration | null): CalDraft {
  if (!cal) return emptyDraft();
  return {
    points: { x1: cal.x.p1, x2: cal.x.p2, y1: cal.y.p1, y2: cal.y.p2 },
    values: { x1: String(cal.x.v1), x2: String(cal.x.v2), y1: String(cal.y.v1), y2: String(cal.y.v2) },
    scale: { x: cal.x.scale, y: cal.y.scale },
  };
}

export function nextSlot(d: CalDraft): CalSlot | null {
  return CAL_SLOTS.find(s => d.points[s] === null) ?? null;
}

/** Parses a typed number. Accepts '.' or a single ',' as the decimal mark; null when not a finite number. */
export function parseNumber(text: string): number | null {
  let t = text.trim();
  if (t === '') return null;
  if (!t.includes('.') && (t.match(/,/g)?.length ?? 0) === 1) t = t.replace(',', '.');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t)) return null;
  const v = Number(t);
  if (!Number.isFinite(v)) return null;
  return v === 0 ? 0 : v;
}

export function draftToCalibration(d: CalDraft): { ok: true; cal: Calibration } | { ok: false; issues: CalIssue[] } {
  const issues: CalIssue[] = [];
  for (const slot of CAL_SLOTS) if (!d.points[slot]) issues.push({ code: 'missingPoint', slot });
  for (const slot of CAL_SLOTS) if (d.values[slot].trim() === '') issues.push({ code: 'missingValue', slot });
  const v = {} as Record<CalSlot, number>;
  for (const slot of CAL_SLOTS) {
    if (d.values[slot].trim() === '') continue;
    const n = parseNumber(d.values[slot]);
    if (n === null) issues.push({ code: 'badNumber', slot });
    else v[slot] = n;
  }
  if (issues.length > 0) return { ok: false, issues };
  const p = d.points as Record<CalSlot, Vec2>;
  const cal: Calibration = {
    x: { p1: p.x1, v1: v.x1, p2: p.x2, v2: v.x2, scale: d.scale.x },
    y: { p1: p.y1, v1: v.y1, p2: p.y2, v2: v.y2, scale: d.scale.y },
  };
  try {
    createTransform(cal);
  } catch (e) {
    if (!(e instanceof CalibrationError)) throw e;
    if (e.code === 'degenerate' || e.axis === null) return { ok: false, issues: [{ code: 'degenerate' }] };
    if (e.code === 'notFinite') return { ok: false, issues: [{ code: 'badNumber', slot: `${e.axis}1` }] };
    return { ok: false, issues: [{ code: e.code, axis: e.axis }] };
  }
  return { ok: true, cal };
}
