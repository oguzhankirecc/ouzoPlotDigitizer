import { COARSE } from './coarse';
import { CAL_SLOTS, type CalDraft, type CalSlot } from '../core/calibrationDraft';
import type { Vec2 } from '../core/types';
import { imageToScreen, type Viewport } from './viewport';

/** Pick radius around a calibration marker, in CSS pixels. */
export const CAL_HIT_RADIUS = COARSE ? 16 : 8;
export const CAL_COLORS = { x: '#d9480f', y: '#1971c2' } as const;
const ARM = 7;
const RING = 6;

const axisOf = (slot: CalSlot): 'x' | 'y' => (slot[0] === 'x' ? 'x' : 'y');
const labelOf = (slot: CalSlot) => slot.toUpperCase();

/** The placed marker nearest to `screen` within CAL_HIT_RADIUS; ties go to the earlier slot. */
export function hitCalPoint(draft: CalDraft, v: Viewport, screen: Vec2): CalSlot | null {
  let best: CalSlot | null = null;
  let bestD = Infinity;
  for (const slot of CAL_SLOTS) {
    const p = draft.points[slot];
    if (!p) continue;
    const s = imageToScreen(v, p);
    const d = Math.hypot(s.x - screen.x, s.y - screen.y);
    if (d <= CAL_HIT_RADIUS && d < bestD) { best = slot; bestD = d; }
  }
  return best;
}

/** Draws the calibration markers in screen space, at a fixed on-screen size. */
export function drawCalibration(
  ctx: CanvasRenderingContext2D, draft: CalDraft, selected: CalSlot | null, v: Viewport, dpr: number,
): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const axis of ['x', 'y'] as const) {
    const a = draft.points[`${axis}1`], b = draft.points[`${axis}2`];
    if (!a || !b) continue;
    const sa = imageToScreen(v, a), sb = imageToScreen(v, b);
    ctx.strokeStyle = CAL_COLORS[axis];
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(sa.x, sa.y);
    ctx.lineTo(sb.x, sb.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.font = '600 12px system-ui, sans-serif';
  for (const slot of CAL_SLOTS) {
    const p = draft.points[slot];
    if (!p) continue;
    const s = imageToScreen(v, p);
    const color = CAL_COLORS[axisOf(slot)];
    const sel = slot === selected;
    ctx.strokeStyle = color;
    ctx.lineWidth = sel ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, RING, 0, Math.PI * 2);
    if (sel) {
      ctx.fillStyle = `${color}40`;
      ctx.fill();
    }
    ctx.moveTo(s.x - ARM, s.y); ctx.lineTo(s.x + ARM, s.y);
    ctx.moveTo(s.x, s.y - ARM); ctx.lineTo(s.x, s.y + ARM);
    ctx.stroke();
    // X labels go up-right, Y labels up-left, so X1 and Y1 on a shared origin stay readable.
    ctx.fillStyle = color;
    ctx.textAlign = axisOf(slot) === 'x' ? 'left' : 'right';
    ctx.fillText(labelOf(slot), s.x + (axisOf(slot) === 'x' ? 1 : -1) * (RING + 3), s.y - RING - 3);
  }
}
