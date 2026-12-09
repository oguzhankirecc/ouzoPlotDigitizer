import { parseHex } from './color';
import { MAX_DIGITS } from './export';
import type { Calibration, Project, Series } from './types';

export const FILE_FORMAT = 'ouzoplot';
export const FILE_VERSION = 1;

export class ProjectFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProjectFileError';
  }
}

export function serializeProject(p: Project): string {
  return JSON.stringify({ format: FILE_FORMAT, version: FILE_VERSION, ...p }, null, 2);
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isVec = (v: unknown) => isObj(v) && isNum(v.x) && isNum(v.y);
const isVecArr = (v: unknown) => Array.isArray(v) && v.every(isVec);
const isN = (v: unknown) => Number.isInteger(v) && (v as number) >= 2;

function fail(what: string): never {
  throw new ProjectFileError(`invalid project file: ${what}`);
}

function checkAxis(a: unknown, name: string) {
  if (!isObj(a) || !isVec(a.p1) || !isVec(a.p2) || !isNum(a.v1) || !isNum(a.v2) || (a.scale !== 'linear' && a.scale !== 'log')) {
    fail(`calibration.${name}`);
  }
}

function checkPart(p: unknown, where: string) {
  if (!isObj(p) || typeof p.id !== 'string') fail(where);
  const detachedOk = p.detached === null || isVecArr(p.detached);
  switch (p.type) {
    case 'line':
      if (!Array.isArray(p.ends) || p.ends.length !== 2 || !isVecArr(p.ends) || !isN(p.n) || !detachedOk) fail(where);
      break;
    case 'spline':
      if (!isVecArr(p.controls) || (p.controls as unknown[]).length === 0 || !isN(p.n) || !detachedOk) fail(where);
      break;
    case 'points':
      if (!isVecArr(p.points)) fail(where);
      break;
    default:
      fail(`${where}: unknown part type ${String(p.type)}`);
  }
}

const isEndRef = (r: unknown) => Array.isArray(r) && r.length === 2 && typeof r[0] === 'string' && (r[1] === 'start' || r[1] === 'end');

function checkSeries(s: unknown, i: number) {
  const where = `series[${i}]`;
  if (!isObj(s) || typeof s.id !== 'string' || typeof s.name !== 'string' || typeof s.color !== 'string'
    || typeof s.visible !== 'boolean' || typeof s.locked !== 'boolean' || (s.order !== 'x' && s.order !== 'path')
    || !Array.isArray(s.parts) || !Array.isArray(s.joints)) fail(where);
  if (s.detect !== undefined) {
    const d = s.detect;
    if (!isObj(d) || typeof d.color !== 'string' || !parseHex(d.color)
      || !Number.isInteger(d.tolerance) || (d.tolerance as number) < 0 || (d.tolerance as number) > 100) fail(`${where}.detect`);
  }
  s.parts.forEach((p, j) => checkPart(p, `${where}.parts[${j}]`));
  const types = new Map<string, unknown>();
  for (const p of s.parts as Obj[]) {
    if (types.has(p.id as string)) fail(`${where}: duplicate part id ${String(p.id)}`);
    types.set(p.id as string, p.type);
  }
  const usedEnds = new Set<string>();
  s.joints.forEach((j, k) => {
    const jw = `${where}.joints[${k}]`;
    if (!isObj(j) || !isEndRef(j.a) || !isEndRef(j.b) || (j.kind !== 'corner' && j.kind !== 'tangent')) fail(jw);
    const a = j.a as [string, string];
    const b = j.b as [string, string];
    const ta = types.get(a[0]);
    const tb = types.get(b[0]);
    if (ta === undefined || tb === undefined) fail(`${jw}: refers to a missing part`);
    if (ta === 'points' || tb === 'points') fail(`${jw}: points parts cannot be joined`);
    if (a[0] === b[0]) fail(`${jw}: a part cannot be joined to itself`);
    if (j.kind === 'tangent' && ta === 'line' && tb === 'line') fail(`${jw}: two lines cannot have a tangent joint`);
    for (const e of [a.join('.'), b.join('.')]) {
      if (usedEnds.has(e)) fail(`${jw}: end ${e} has more than one joint`);
      usedEnds.add(e);
    }
  });
}

export function parseProject(text: string): Project {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new ProjectFileError('the file is not valid JSON');
  }
  if (!isObj(raw) || raw.format !== FILE_FORMAT) throw new ProjectFileError(`not an ${FILE_FORMAT} project file`);
  if (!Number.isInteger(raw.version) || (raw.version as number) < 1) fail('version');
  if ((raw.version as number) > FILE_VERSION) {
    throw new ProjectFileError(`this project was saved by a newer version (file version ${String(raw.version)})`);
  }
  const { image, calibration, series, export: exp } = raw;
  if (image !== null && !(isObj(image) && typeof image.name === 'string' && typeof image.dataUrl === 'string')) fail('image');
  if (calibration !== null) {
    if (!isObj(calibration)) fail('calibration');
    checkAxis(calibration.x, 'x');
    checkAxis(calibration.y, 'y');
  }
  if (!Array.isArray(series)) fail('series');
  series.forEach(checkSeries);
  const ids = new Set(series.map(q => (q as Obj).id));
  if (ids.size !== series.length) fail('duplicate series id');
  if (!isObj(exp) || (exp.decimal !== '.' && exp.decimal !== ',') || !Number.isInteger(exp.digits)
    || (exp.digits as number) < 0 || (exp.digits as number) > MAX_DIGITS
    || (exp.layout !== 'wide' && exp.layout !== 'long')) fail('export');
  return {
    image: image as Project['image'],
    calibration: calibration as Calibration | null,
    series: series as Series[],
    export: exp as unknown as Project['export'],
  };
}
