import type { Vec2 } from '../core/types';

/** What two fingers did since the last move: the centre's shift (CSS px), and the new distance over the old. */
export interface PinchStep { center: Vec2; dx: number; dy: number; ratio: number }

/** Tracks touch pointers; with exactly two, `move` reports the pinch/pan step. */
export class Pinch {
  private pts = new Map<number, Vec2>();

  get size(): number { return this.pts.size; }

  down(id: number, p: Vec2): void { this.pts.set(id, p); }
  up(id: number): void { this.pts.delete(id); }
  clear(): void { this.pts.clear(); }

  move(id: number, p: Vec2): PinchStep | null {
    if (!this.pts.has(id)) return null;
    if (this.pts.size !== 2) { this.pts.set(id, p); return null; }
    const [a, b] = [...this.pts.values()];
    const before = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
    this.pts.set(id, p);
    const [c, e] = [...this.pts.values()];
    const after = { x: (c.x + e.x) / 2, y: (c.y + e.y) / 2, d: Math.hypot(c.x - e.x, c.y - e.y) };
    const ratio = before.d > 1e-6 && after.d > 1e-6 ? after.d / before.d : 1;
    return { center: { x: after.x, y: after.y }, dx: after.x - before.x, dy: after.y - before.y, ratio };
  }
}
