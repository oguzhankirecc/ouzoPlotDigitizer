import type { AxisCalibration, Calibration, Vec2 } from './types';

export type CalibrationErrorCode = 'notFinite' | 'logNonPositive' | 'sameValue' | 'degenerate';

export class CalibrationError extends Error {
  readonly code: CalibrationErrorCode;
  /** The axis at fault, or null when the problem involves both axes. */
  readonly axis: 'x' | 'y' | null;
  constructor(code: CalibrationErrorCode, axis: 'x' | 'y' | null, message: string) {
    super(message);
    this.name = 'CalibrationError';
    this.code = code;
    this.axis = axis;
  }
}

export interface Transform {
  /** Image pixel → data value. */
  toData(p: Vec2): Vec2;
  /** Data value → image pixel. */
  toPixel(d: Vec2): Vec2;
}

const sub = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y });
const cross = (a: Vec2, b: Vec2): number => a.x * b.y - a.y * b.x;
const len = (a: Vec2): number => Math.hypot(a.x, a.y);

/** Maps an axis value into the space where interpolation is linear. */
function makeAxis(axis: AxisCalibration, name: 'x' | 'y') {
  const { v1, v2, scale } = axis;
  if (!Number.isFinite(v1) || !Number.isFinite(v2)) {
    throw new CalibrationError('notFinite', name, `${name} axis: values must be finite numbers`);
  }
  if (scale === 'log' && (v1 <= 0 || v2 <= 0)) {
    throw new CalibrationError('logNonPositive', name, `${name} axis: log scale needs values greater than 0`);
  }
  if (v1 === v2) {
    throw new CalibrationError('sameValue', name, `${name} axis: the two reference values must differ`);
  }
  const g = scale === 'log' ? Math.log10 : (v: number) => v;
  const gInv = scale === 'log' ? (u: number) => 10 ** u : (u: number) => u;
  const g1 = g(v1);
  const g2 = g(v2);
  return {
    /** Parameter t (0 at p1, 1 at p2) → value. */
    value: (t: number) => gInv(g1 + t * (g2 - g1)),
    /** Value → parameter t. */
    param: (v: number) => (g(v) - g1) / (g2 - g1),
  };
}

/**
 * Builds the pixel ↔ data transform from four reference points.
 * Skewed or rotated axes are handled by oblique projection: the x value of a
 * pixel is read along the x-axis line, moving parallel to the y axis, and
 * vice versa.
 */
export function createTransform(cal: Calibration): Transform {
  const ax = makeAxis(cal.x, 'x');
  const ay = makeAxis(cal.y, 'y');
  const X1 = cal.x.p1;
  const Y1 = cal.y.p1;
  const ex = sub(cal.x.p2, X1);
  const ey = sub(cal.y.p2, Y1);
  const det = cross(ex, ey);
  if (len(ex) === 0 || len(ey) === 0 || Math.abs(det) < 1e-9 * len(ex) * len(ey)) {
    throw new CalibrationError('degenerate', null, 'x and y axes must not be parallel and their points must differ');
  }
  const w = sub(Y1, X1);
  const beta = cross(ex, w) / det;

  return {
    toData(p) {
      const dx = sub(p, X1);
      const dy = sub(p, Y1);
      const tx = cross(dx, ey) / det;
      const ty = cross(ex, dy) / det;
      return { x: ax.value(tx), y: ay.value(ty) };
    },
    toPixel(d) {
      const tx = ax.param(d.x);
      const ty = ay.param(d.y);
      return {
        x: X1.x + tx * ex.x + (beta + ty) * ey.x,
        y: X1.y + tx * ex.y + (beta + ty) * ey.y,
      };
    },
  };
}
