import type { Vec2 } from '../core/types';

/** Loupe edge in CSS pixels. */
export const LOUPE_SIZE = 140;

/** Screen pixels per image pixel inside the loupe. */
export function loupeScale(viewScale: number): number {
  return Math.max(8, viewScale * 2);
}

/** Image rectangle shown in the loupe, centred on `center`. */
export function loupeSource(center: Vec2, scale: number, size = LOUPE_SIZE) {
  const side = size / scale;
  return { sx: center.x - side / 2, sy: center.y - side / 2, sw: side, sh: side };
}
