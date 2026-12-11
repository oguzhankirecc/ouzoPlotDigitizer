import { createTransform } from './calibration';
import { parseNumber } from './calibrationDraft';
import { ExportError, formatNumber, MAX_DIGITS, quote } from './export';
import { partPolyline } from './model';
import type { ExportSettings, Project, Series, Vec2 } from './types';

/** Largest number of x values one list may expand to. */
export const MAX_X_VALUES = 10_000;

/** The drawn curve of each part: line and spline shapes, or a detached part's points joined in order. Points parts have none. */
function curvePolylines(s: Series): Vec2[][] {
  const out: Vec2[][] = [];
  for (const part of s.parts) {
    if (part.type === 'points') continue;
    const poly = part.detached ?? partPolyline(s, part);
    if (poly.length >= 2) out.push(poly);
  }
  return out;
}

const close = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * (1 + Math.abs(a));

/**
 * The y values (data space) where a series' curve crosses the vertical data line `x`: one per crossing,
 * part by part in the series' part order, along each part. Nothing outside the drawn curve: no
 * extrapolation. Points parts have no curve and give nothing. Works on log axes and skewed axes
 * because it intersects in pixel space, where "x = const" is a straight line.
 */
export function seriesAtX(p: Project, seriesId: string, x: number): number[] {
  if (!p.calibration) throw new ExportError('the axes are not calibrated');
  const s = p.series.find(q => q.id === seriesId);
  if (!s) throw new ExportError(`series ${seriesId} not found`);
  const log = p.calibration.x.scale === 'log';
  if (!Number.isFinite(x) || (log && x <= 0)) return [];
  const t = createTransform(p.calibration);
  const g = log ? Math.log10 : (v: number) => v;
  const target = g(x);
  const eps = 1e-9 * (1 + Math.abs(target));
  const out: number[] = [];
  const push = (y: number) => { if (!out.length || !close(out[out.length - 1], y)) out.push(y); };
  for (const poly of curvePolylines(s)) {
    const d = poly.map(q => t.toData(q));
    const f = d.map(q => g(q.x) - target);
    for (let i = 1; i < poly.length; i++) {
      const fa = f[i - 1], fb = f[i];
      if ((fa < 0) === (fb < 0) && !(fa === 0 && fb === 0)) continue;   // same side (0 counts as non-negative)
      if (fa === fb) { push(d[i - 1].y); continue; }                    // a segment lying on the line
      const u = fa / (fa - fb);
      const q = { x: poly[i - 1].x + u * (poly[i].x - poly[i - 1].x), y: poly[i - 1].y + u * (poly[i].y - poly[i - 1].y) };
      push(t.toData(q).y);
    }
    // A curve that ends exactly on the line (approaching from the non-negative side) is a crossing too.
    const last = f.length - 1;
    if (Math.abs(f[last]) <= eps) push(d[last].y);
    if (Math.abs(f[0]) <= eps) push(d[0].y);
  }
  return out;
}

export type XListIssue = 'empty' | 'badNumber' | 'badRange' | 'tooMany';
export type XList = { ok: true; xs: number[] } | { ok: false; issue: XListIssue; token?: string };

/** Rounds away float noise from `a + k·step` (0.30000000000000004 → 0.3). */
const tidy = (v: number) => Number(v.toPrecision(MAX_DIGITS - 3));

/**
 * Parses the typed x values. Separators: spaces, line breaks, `;`, and a comma followed by a space
 * (a comma inside a number is its decimal mark: `0,5` is 0.5). A token `a:step:b` is every value
 * from a to b in steps of `step`; `a:*factor:b` multiplies by `factor` each time (for log axes).
 * Order is kept; the list may hold at most MAX_X_VALUES values.
 */
export function parseXList(text: string): XList {
  const tokens = text.replace(/,\s+/g, ' ').split(/[;\s]+/).filter(s => s !== '');
  if (tokens.length === 0) return { ok: false, issue: 'empty' };
  const xs: number[] = [];
  for (const token of tokens) {
    if (!token.includes(':')) {
      const v = parseNumber(token);
      if (v === null) return { ok: false, issue: 'badNumber', token };
      xs.push(v);
    } else {
      const parts = token.split(':');
      const geometric = parts.length === 3 && parts[1].startsWith('*');
      const a = parseNumber(parts[0]);
      const step = parts.length === 3 ? parseNumber(geometric ? parts[1].slice(1) : parts[1]) : null;
      const b = parts.length === 3 ? parseNumber(parts[2]) : null;
      if (parts.length !== 3 || a === null || step === null || b === null) return { ok: false, issue: 'badRange', token };
      let count: number;
      if (geometric) {
        if (step <= 1 || a <= 0 || b < a) return { ok: false, issue: 'badRange', token };
        count = Math.floor(Math.log(b / a) / Math.log(step) + 1e-9) + 1;
      } else {
        if (step === 0 || (b - a) / step < 0) return { ok: false, issue: 'badRange', token };
        count = Math.floor((b - a) / step + 1e-9) + 1;
      }
      if (xs.length + count > MAX_X_VALUES) return { ok: false, issue: 'tooMany', token };
      for (let k = 0; k < count; k++) xs.push(tidy(geometric ? a * step ** k : a + k * step));
    }
    if (xs.length > MAX_X_VALUES) return { ok: false, issue: 'tooMany', token };
  }
  return { ok: true, xs };
}

export interface AtXTable {
  /** Rows end with \r\n separators like `formatTable`; the first row is the header. */
  text: string;
  /** Data rows written. */
  rows: number;
  /** (series, x) cells where the curve crosses x more than once. Wide layout keeps the first crossing. */
  multi: number;
  /** (series, x) cells where the curve has no value (x outside the drawn curve). */
  empty: number;
}

/**
 * Every series read at the same x values. Wide: one x column, then one y column per series (empty
 * where the series has no value, the first crossing where it has several). Long: series, x, y with
 * one row per crossing and none where there is no value.
 */
export function formatTableAtX(
  p: Project, xs: number[], opts: { layout: 'wide' | 'long'; decimal: '.' | ','; digits: number; delimiter: '\t' | ',' | ';' },
): AtXTable {
  const { layout, decimal, digits, delimiter } = opts;
  if (decimal === delimiter) throw new ExportError('decimal separator and field delimiter must differ');
  if (!Number.isInteger(digits) || digits < 0 || digits > MAX_DIGITS) throw new ExportError(`digits must be an integer 0–${MAX_DIGITS}`);
  const num = (v: number) => formatNumber(v, digits, decimal);
  const q = (c: string) => quote(c, delimiter);
  const read = p.series.map(s => xs.map(x => seriesAtX(p, s.id, x)));
  let multi = 0, empty = 0;
  for (const per of read) for (const ys of per) { if (ys.length > 1) multi++; else if (ys.length === 0) empty++; }
  const rows: string[][] = [];
  if (layout === 'long') {
    rows.push(['series', 'x', 'y']);
    p.series.forEach((s, i) => xs.forEach((x, k) => { for (const y of read[i][k]) rows.push([q(s.name), num(x), num(y)]); }));
  } else {
    rows.push(['x', ...p.series.map(s => q(s.name))]);
    xs.forEach((x, k) => rows.push([num(x), ...read.map(per => (per[k].length ? num(per[k][0]) : ''))]));
  }
  return { text: rows.map(r => r.join(delimiter)).join('\r\n'), rows: rows.length - 1, multi, empty };
}

/** `formatTableAtX` with the delimiter a target needs (tab for the clipboard; `;` or `,` for a CSV file). */
export function exportTextAtX(p: Project, s: ExportSettings, target: 'clipboard' | 'csv', xs: number[]): AtXTable {
  if (!p.calibration) throw new ExportError('the axes are not calibrated');
  const delimiter = target === 'clipboard' ? '\t' : s.decimal === ',' ? ';' : ',';
  return formatTableAtX(p, xs, { layout: s.layout, decimal: s.decimal, digits: s.digits, delimiter });
}

/** Two image-pixel points on the vertical data line `x` (for drawing the guide); null when `x` is not valid on this axis. */
export function guideLine(p: Project, x: number): [Vec2, Vec2] | null {
  const cal = p.calibration;
  if (!cal || !Number.isFinite(x) || (cal.x.scale === 'log' && x <= 0)) return null;
  const t = createTransform(cal);
  return [t.toPixel({ x, y: cal.y.v1 }), t.toPixel({ x, y: cal.y.v2 })];
}
