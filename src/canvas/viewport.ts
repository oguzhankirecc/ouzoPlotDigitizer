import type { Vec2 } from '../core/types';

/** screen = image · scale + offset (CSS pixels). */
export interface Viewport { scale: number; offsetX: number; offsetY: number }

export const MIN_SCALE = 0.02;
export const MAX_SCALE = 64;
export const FIT_PADDING = 24;

const clampScale = (s: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));

export function imageToScreen(v: Viewport, p: Vec2): Vec2 {
  return { x: p.x * v.scale + v.offsetX, y: p.y * v.scale + v.offsetY };
}

export function screenToImage(v: Viewport, s: Vec2): Vec2 {
  return { x: (s.x - v.offsetX) / v.scale, y: (s.y - v.offsetY) / v.scale };
}

/** Sets the scale while keeping the image point under `screen` fixed. */
export function zoomTo(v: Viewport, screen: Vec2, scale: number): Viewport {
  if (!Number.isFinite(scale) || scale <= 0) return v;
  const next = clampScale(scale);
  const p = screenToImage(v, screen);
  return { scale: next, offsetX: screen.x - p.x * next, offsetY: screen.y - p.y * next };
}

export function zoomAt(v: Viewport, screen: Vec2, factor: number): Viewport {
  if (!Number.isFinite(factor) || factor <= 0) return v;
  return zoomTo(v, screen, v.scale * factor);
}

export function panBy(v: Viewport, dx: number, dy: number): Viewport {
  return { ...v, offsetX: v.offsetX + dx, offsetY: v.offsetY + dy };
}

/** Whole image visible, centred, with FIT_PADDING around it. */
export function fitToView(imgW: number, imgH: number, viewW: number, viewH: number): Viewport {
  const raw = Math.min((viewW - 2 * FIT_PADDING) / imgW, (viewH - 2 * FIT_PADDING) / imgH);
  const scale = Number.isFinite(raw) && raw > 0 ? clampScale(raw) : MIN_SCALE;
  return { scale, offsetX: (viewW - imgW * scale) / 2, offsetY: (viewH - imgH * scale) / 2 };
}

export function wheelFactor(deltaY: number): number {
  return Math.exp(-deltaY * 0.0015);
}
