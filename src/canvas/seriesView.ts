import { partEnd } from '../core/joints';
import { partSamples } from '../core/model';
import { splineToPolyline } from '../core/spline';
import type { PointRef, Project, Region, Vec2 } from '../core/types';
import { sameRef, vertexPosition, vertexRefs } from '../core/vertices';
import type { Drawing, Selection } from '../state/store';
import { partPolyline } from './hitTest';
import { imageToScreen, type Viewport } from './viewport';

const SAMPLE_R = 3;
const POINT_R = 4;
const HANDLE = 7;

function strokePolyline(ctx: CanvasRenderingContext2D, pts: Vec2[]): void {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
}

/** Width of the halo under a selected part, CSS px. */
const HALO = 10;
/** Marks beyond the visible area by more than this (CSS px) are skipped. */
const CULL_MARGIN = 10;

/** Dots of radius r at image points `pts`, as one path; those off screen are skipped. */
function dots(ctx: CanvasRenderingContext2D, pts: Vec2[], r: number, v: Viewport, view: { width: number; height: number } | undefined): void {
  const x0 = -CULL_MARGIN, y0 = -CULL_MARGIN;
  const x1 = (view?.width ?? Infinity) + CULL_MARGIN, y1 = (view?.height ?? Infinity) + CULL_MARGIN;
  ctx.beginPath();
  let any = false;
  for (const q of pts) {
    const x = q.x * v.scale + v.offsetX, y = q.y * v.scale + v.offsetY;
    if (x < x0 || x > x1 || y < y0 || y > y1) continue;
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, Math.PI * 2);
    any = true;
  }
  if (any) ctx.fill();
}

function handle(ctx: CanvasRenderingContext2D, q: Vec2, color: string, selected: boolean): void {
  const h = HANDLE / 2;
  ctx.fillStyle = selected ? color : '#ffffff';
  ctx.fillRect(q.x - h, q.y - h, HANDLE, HANDLE);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(q.x - h, q.y - h, HANDLE, HANDLE);
}

/** Visible series: shapes, sample points, and handles of selected parts, in screen space. */
export function drawSeries(
  ctx: CanvasRenderingContext2D, p: Project, v: Viewport, dpr: number, sel: Selection, view?: { width: number; height: number },
): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const toS = (q: Vec2) => imageToScreen(v, q);
  for (const s of p.series) {
    if (!s.visible) continue;
    for (const part of s.parts) {
      if (part.hidden) continue;
      const partSelected = sel.parts.some(k => k.seriesId === s.id && k.partId === part.id);
      const selVertices = sel.vertices.filter(r => r.seriesId === s.id && r.partId === part.id);
      const isSel = (r: PointRef) => partSelected || selVertices.some(q => sameRef(q, r));
      const line = partPolyline(s, part).map(toS);
      if (partSelected) {
        // A wide translucent halo makes the selected part stand out from the others.
        ctx.strokeStyle = `${s.color}59`;
        ctx.lineWidth = HALO;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        if (part.type === 'points') { ctx.fillStyle = `${s.color}59`; dots(ctx, part.points, HALO / 2, v, view); }
        else strokePolyline(ctx, line);
        ctx.lineCap = 'butt';
      }
      ctx.strokeStyle = s.color;
      ctx.fillStyle = s.color;
      ctx.lineWidth = partSelected ? 3.5 : 2;
      strokePolyline(ctx, line);
      if (part.type === 'points') dots(ctx, part.points, POINT_R, v, view);
      else dots(ctx, partSamples(s, part.id), SAMPLE_R, v, view);
      if (!partSelected && selVertices.length === 0) continue;
      for (const ref of vertexRefs(s.id, part)) {
        if (part.type === 'points' || ref.kind === 'detached') {
          if (isSel(ref)) handle(ctx, toS(vertexPosition(p, ref)!), s.color, true);
          continue;
        }
        handle(ctx, toS(vertexPosition(p, ref)!), s.color, selVertices.some(q => sameRef(q, ref)));
      }
    }
  }
}

/** The shape being drawn, stretched to the cursor (screen space). */
export function drawDrawing(
  ctx: CanvasRenderingContext2D, d: Drawing, cursor: Vec2 | null, color: string, v: Viewport, dpr: number,
): void {
  if (!d || d.tool === 'point') return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const pts = d.points.map(q => imageToScreen(v, q));
  const all = cursor ? [...pts, cursor] : pts;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash([]);
  if (d.tool === 'freehand') { strokePolyline(ctx, pts); return; }
  if (d.tool === 'line') strokePolyline(ctx, all.slice(0, 2));
  else strokePolyline(ctx, all.length >= 2 ? splineToPolyline(all) : all);
  for (const q of pts) handle(ctx, q, color, false);
}

export function drawBox(ctx: CanvasRenderingContext2D, a: Vec2, b: Vec2, dpr: number): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(a.x - b.x), h = Math.abs(a.y - b.y);
  ctx.fillStyle = 'rgba(25,113,194,0.08)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#1971c2';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(x, y, w, h);
  ctx.setLineDash([]);
}

const AREA_COLOR = '#f08c00';

/** Auto extraction search regions (image px): rectangles dashed, brush strokes as a translucent band. */
export function drawAreas(ctx: CanvasRenderingContext2D, areas: Region[], v: Viewport, dpr: number): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const r of areas) {
    if (r.type === 'rect') {
      const x = r.x * v.scale + v.offsetX, y = r.y * v.scale + v.offsetY;
      ctx.fillStyle = 'rgba(240,140,0,0.08)';
      ctx.fillRect(x, y, r.width * v.scale, r.height * v.scale);
      ctx.strokeStyle = AREA_COLOR;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(x, y, r.width * v.scale, r.height * v.scale);
      ctx.setLineDash([]);
      continue;
    }
    const pts = r.points.map(q => imageToScreen(v, q));
    ctx.globalAlpha = 0.25;
    ctx.strokeStyle = AREA_COLOR;
    ctx.fillStyle = AREA_COLOR;
    ctx.lineWidth = 2 * r.radius * v.scale;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, r.radius * v.scale, 0, Math.PI * 2);
      ctx.fill();
    } else {
      strokePolyline(ctx, pts);
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
  }
}

/** The brush outline around the cursor (CSS px). */
export function drawBrushCursor(ctx: CanvasRenderingContext2D, at: Vec2, radius: number, dpr: number): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.strokeStyle = AREA_COLOR;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(at.x, at.y, radius, 0, Math.PI * 2);
  ctx.stroke();
}

const JOINT_R = 6;
const TANGENT_R = 9;

/** Rings at joints: one for a corner, two for a tangent; faded when a detached part locks the joint. */
export function drawJoints(ctx: CanvasRenderingContext2D, p: Project, v: Viewport, dpr: number): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const s of p.series) {
    if (!s.visible) continue;
    for (const j of s.joints) {
      const a = s.parts.find(q => q.id === j.a[0]);
      const b = s.parts.find(q => q.id === j.b[0]);
      if (!a || !b || a.type === 'points' || a.hidden || b.hidden) continue;
      const q = imageToScreen(v, partEnd(a, j.a[1]));
      const locked = a.detached !== null || (b.type !== 'points' && b.detached !== null);
      ctx.globalAlpha = locked ? 0.5 : 1;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 1.5;
      for (const r of j.kind === 'tangent' ? [JOINT_R, TANGENT_R] : [JOINT_R]) {
        ctx.beginPath();
        ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
}
