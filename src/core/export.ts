import { createTransform } from './calibration';
import { partnerOf } from './joints';
import { findPart, partSamples } from './model';
import type { EndName, ExportSettings, Project, Series, Vec2 } from './types';

export class ExportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ExportError';
  }
}

/** Beyond 15 decimals a double carries no more information. */
export const MAX_DIGITS = 15;

export interface TableOptions {
  layout: 'wide' | 'long';
  decimal: '.' | ',';
  digits: number;
  delimiter: '\t' | ',' | ';';
}

const other = (e: EndName): EndName => (e === 'start' ? 'end' : 'start');
const same = (a: Vec2, b: Vec2) => a.x === b.x && a.y === b.y;

/** Where to enter a chain that contains `partId`: its free end, or the part's start for a closed loop. */
function chainStart(s: Series, partId: string): [string, EndName] {
  let cur: [string, EndName] = [partId, 'start'];
  for (let guard = 0; guard <= s.parts.length; guard++) {
    const link = partnerOf(s, cur);
    if (!link) return cur;
    const prevPart = link.other[0];
    if (prevPart === partId) return [partId, 'start'];
    cur = [prevPart, other(link.other[1])];
  }
  return [partId, 'start'];
}

/** Pixel-space points of a series in path order: chains in part order, joint points once. */
function pathOrderedPixels(s: Series): Vec2[] {
  const visited = new Set<string>();
  const out: Vec2[] = [];
  for (const part of s.parts) {
    if (visited.has(part.id)) continue;
    let [id, entry] = part.type === 'points' ? [part.id, 'start' as EndName] : chainStart(s, part.id);
    let continuing = false;
    const chainFrom = out.length;
    while (!visited.has(id)) {
      visited.add(id);
      const samples = partSamples(s, id);
      const ordered = entry === 'start' ? samples : samples.slice().reverse();
      for (let i = 0; i < ordered.length; i++) {
        if (i === 0 && continuing && out.length > 0 && same(out[out.length - 1], ordered[0])) continue;
        out.push(ordered[i]);
      }
      if (findPart(s, id).type === 'points') break;
      const link = partnerOf(s, [id, other(entry)]);
      if (!link) break;
      [id, entry] = link.other;
      continuing = true;
    }
    // Closed loop: the last joint is the chain's first point; write it once.
    if (out.length - chainFrom > 1 && same(out[out.length - 1], out[chainFrom]) && part.type !== 'points') out.pop();
  }
  return out;
}

/** Data-space points of a series, ordered by the series' sort setting. */
export function seriesDataPoints(p: Project, seriesId: string): Vec2[] {
  if (!p.calibration) throw new ExportError('the axes are not calibrated');
  const s = p.series.find(q => q.id === seriesId);
  if (!s) throw new ExportError(`series ${seriesId} not found`);
  const t = createTransform(p.calibration);
  const pixels = pathOrderedPixels(s);
  const data = pixels.map(q => t.toData(q));
  if (s.order === 'x') data.sort((a, b) => a.x - b.x); // stable
  return data;
}

export function formatNumber(v: number, digits: number, decimal: '.' | ','): string {
  let s = v.toFixed(digits);
  if (Number(s) === 0) s = s.replace('-', '');
  return decimal === '.' ? s : s.replace('.', ',');
}

export function quote(cell: string, delimiter: string): string {
  return cell.includes(delimiter) || cell.includes('"') || /[\r\n]/.test(cell)
    ? `"${cell.replace(/"/g, '""')}"`
    : cell;
}

/** All series as one text table (clipboard or CSV). Rows end with \r\n for Excel. */
export function formatTable(p: Project, opts: TableOptions): string {
  const { layout, decimal, digits, delimiter } = opts;
  if (decimal === delimiter) throw new ExportError('decimal separator and field delimiter must differ');
  if (!Number.isInteger(digits) || digits < 0 || digits > MAX_DIGITS) throw new ExportError(`digits must be an integer 0–${MAX_DIGITS}`);
  const num = (v: number) => formatNumber(v, digits, decimal);
  const q = (c: string) => quote(c, delimiter);
  const all = p.series.map(s => ({ name: s.name, points: seriesDataPoints(p, s.id) }));
  const rows: string[][] = [];
  if (layout === 'long') {
    rows.push(['series', 'x', 'y']);
    for (const s of all) for (const pt of s.points) rows.push([q(s.name), num(pt.x), num(pt.y)]);
  } else {
    rows.push(all.flatMap(s => [q(`${s.name} x`), q(`${s.name} y`)]));
    const n = Math.max(0, ...all.map(s => s.points.length));
    for (let i = 0; i < n; i++) {
      rows.push(all.flatMap(s => (i < s.points.length ? [num(s.points[i].x), num(s.points[i].y)] : ['', ''])));
    }
  }
  return rows.map(r => r.join(delimiter)).join('\r\n');
}

/** The table as text for a target: tab-separated for the clipboard, CSV (`;` when the decimal is `,`) for a file. */
export function exportText(p: Project, s: ExportSettings, target: 'clipboard' | 'csv'): string {
  if (!p.calibration) throw new ExportError('the axes are not calibrated');
  const delimiter = target === 'clipboard' ? '\t' : s.decimal === ',' ? ';' : ',';
  return formatTable(p, { layout: s.layout, decimal: s.decimal, digits: s.digits, delimiter });
}

/** `<image name without folders and extension>.<ext>`, or `ouzoplot.<ext>` when nothing is left. */
export function exportFileName(imageName: string | null, ext: 'csv' | 'ouzoplot.json'): string {
  const base = (imageName ?? '').split(/[\\/]/).pop() ?? '';
  const dot = base.lastIndexOf('.');
  const stem = dot > 0 ? base.slice(0, dot) : dot === 0 ? '' : base;
  return `${stem.trim() === '' ? 'ouzoplot' : stem}.${ext}`;
}
