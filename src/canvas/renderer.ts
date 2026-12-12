import type { CalDraft, CalSlot } from '../core/calibrationDraft';
import type { Part, Project, Region, Vec2 } from '../core/types';
import type { Drawing, Selection } from '../state/store';
import { imageToScreen, type Viewport } from './viewport';
import { drawCalibration } from './calibrationView';
import { drawAreas, drawBox, drawBrushCursor, drawDrawing, drawJoints, drawPreview, drawSeries } from './seriesView';
import type { DecodedImage } from './imageInput';

export const BACKGROUND = '#e9ebef';
export const SHARP_PIXELS_FROM = 4;
export const PIXEL_GRID_FROM = 16;
const GRID_COLOR = 'rgba(0,0,0,0.15)';

export interface Scene {
  /** CSS pixels. */
  width: number;
  height: number;
  dpr: number;
  viewport: Viewport;
  image: DecodedImage | null;
  /** Image-sized layer (matching-colour highlight) drawn right over the image. */
  overlay?: CanvasImageSource | null;
  /** Calibration markers (the calibrate tool's draft, or the saved calibration in the select tool). */
  calibration?: { draft: CalDraft; selected: CalSlot | null } | null;
  project?: Project;
  selection?: Selection;
  drawing?: Drawing;
  drawingColor?: string;
  /** Cursor in CSS pixels, for the shape being drawn. */
  cursorScreen?: Vec2 | null;
  /** Auto extraction search regions in image px (their union is searched). */
  areas?: Region[] | null;
  /** Brush cursor: radius in CSS px, drawn around `cursorScreen`. */
  brushRadius?: number | null;
  /** Auto extraction result not yet added: drawn dashed in the series' colour. */
  preview?: { parts: Part[]; color: string } | null;
  /** The x-reading guide: two image-px points on a vertical data line. */
  guide?: [Vec2, Vec2] | null;
  /** Box selection corners in CSS pixels. */
  box?: { a: Vec2; b: Vec2 } | null;
}

export function drawScene(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const { width, height, dpr, viewport: v, image } = scene;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, width, height);
  if (!image) return;

  ctx.imageSmoothingEnabled = v.scale < SHARP_PIXELS_FROM;
  ctx.setTransform(dpr * v.scale, 0, 0, dpr * v.scale, dpr * v.offsetX, dpr * v.offsetY);
  ctx.drawImage(image.source, 0, 0);
  if (scene.overlay) ctx.drawImage(scene.overlay, 0, 0);

  if (v.scale >= PIXEL_GRID_FROM) drawPixelGrid(ctx, scene, image);
  if (scene.project) {
    drawSeries(ctx, scene.project, v, dpr, scene.selection ?? { parts: [], vertices: [] }, { width, height });
    drawJoints(ctx, scene.project, v, dpr);
  }
  if (scene.preview) drawPreview(ctx, scene.preview.parts, scene.preview.color, v, dpr);
  if (scene.drawing) drawDrawing(ctx, scene.drawing, scene.cursorScreen ?? null, scene.drawingColor ?? '#000', v, dpr);
  if (scene.areas?.length) drawAreas(ctx, scene.areas, v, dpr);
  if (scene.brushRadius && scene.cursorScreen) drawBrushCursor(ctx, scene.cursorScreen, scene.brushRadius, dpr);
  if (scene.guide) drawGuide(ctx, scene.guide, v, dpr, width, height);
  if (scene.box) drawBox(ctx, scene.box.a, scene.box.b, dpr);
  if (scene.calibration) drawCalibration(ctx, scene.calibration.draft, scene.calibration.selected, v, dpr);
}

/** Pixel boundaries of the visible part of the image, 1 device pixel wide. */
function drawPixelGrid(ctx: CanvasRenderingContext2D, scene: Scene, image: DecodedImage): void {
  const { width, height, dpr, viewport: v } = scene;
  const x0 = Math.max(0, Math.floor(-v.offsetX / v.scale));
  const x1 = Math.min(image.width, Math.ceil((width - v.offsetX) / v.scale));
  const y0 = Math.max(0, Math.floor(-v.offsetY / v.scale));
  const y1 = Math.min(image.height, Math.ceil((height - v.offsetY) / v.scale));
  if (x1 < x0 || y1 < y0) return;
  const dev = (img: number, off: number) => Math.round(dpr * (img * v.scale + off)) + 0.5;
  const top = dev(y0, v.offsetY), bottom = dev(y1, v.offsetY);
  const left = dev(x0, v.offsetX), right = dev(x1, v.offsetX);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.strokeStyle = GRID_COLOR;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = x0; i <= x1; i++) { const X = dev(i, v.offsetX); ctx.moveTo(X, top); ctx.lineTo(X, bottom); }
  ctx.stroke();
  ctx.beginPath();
  for (let j = y0; j <= y1; j++) { const Y = dev(j, v.offsetY); ctx.moveTo(left, Y); ctx.lineTo(right, Y); }
  ctx.stroke();
}

/** Dashed vertical data line, extended to the whole canvas (it is straight on log and skewed axes too). */
function drawGuide(ctx: CanvasRenderingContext2D, g: [Vec2, Vec2], v: Viewport, dpr: number, width: number, height: number): void {
  const a = imageToScreen(v, g[0]);
  const b = imageToScreen(v, g[1]);
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  if (d < 1e-6) return;
  const reach = (Math.hypot(width, height) + d) / d;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.save();
  ctx.setLineDash([6, 4]);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#d6336c';
  ctx.beginPath();
  ctx.moveTo(a.x - dx * reach, a.y - dy * reach);
  ctx.lineTo(a.x + dx * reach, a.y + dy * reach);
  ctx.stroke();
  ctx.restore();
}
