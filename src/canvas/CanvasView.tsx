import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { guideLine } from '../core/atX';
import { draftFromCalibration, nextSlot, type CalDraft, type CalSlot } from '../core/calibrationDraft';
import type { Calibration, Vec2 } from '../core/types';
import { PALETTE, SNAP_RADIUS, useApp, useAppStore } from '../state/store';
import { isControl, isTextField } from '../ui/textField';
import { vertexPosition } from '../core/vertices';
import type { Selection } from '../state/selection';
import { hitCalPoint } from './calibrationView';
import { hitTest, verticesInBox, VERTEX_HIT, type Hit } from './hitTest';
import { maskToCanvas } from './highlight';
import { Pinch } from './pinch';
import { drawScene } from './renderer';
import { imageToScreen, screenToImage, wheelFactor } from './viewport';

const MIDDLE = 1;
const DRAG_THRESHOLD = 3;
/** A brush stroke keeps a point every this many screen px. */
const BRUSH_STEP = 3;
/** Freehand: a point is kept when it is this many screen px from the last one; a stroke shorter than STROKE_MIN_LENGTH makes nothing. */
const STROKE_STEP = 2;
const STROKE_MIN_LENGTH = 5;

type SnapStore = { snapAt(p: Vec2, radius: number, seriesId: string | null): Vec2; viewport: { scale: number } };
const snap = (s: SnapStore, p: Vec2, seriesId: string | null) => s.snapAt(p, SNAP_RADIUS / s.viewport.scale, seriesId);

export function CanvasView() {
  const store = useAppStore();
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewport = useApp(s => s.viewport);
  const decoded = useApp(s => s.decoded);
  const viewSize = useApp(s => s.viewSize);
  const calDraft = useApp(s => s.calDraft);
  const selectedCal = useApp(s => s.selectedCal);
  const project = useApp(s => s.history.present);
  const selection = useApp(s => s.selection);
  const drawing = useApp(s => s.drawing);
  const cursor = useApp(s => s.cursor);
  const activeSeriesId = useApp(s => s.activeSeriesId);
  const tool = useApp(s => s.tool);
  const pixels = useApp(s => s.pixels);
  const detect = project.series.find(q => q.id === activeSeriesId)?.detect;
  const detectKey = detect ? `${detect.color}/${detect.tolerance}` : null;
  /** Highlight of pixels matching the active series' line colour, while the eyedropper is on. */
  const [mask, setMask] = useState<{ key: string; pixels: unknown; canvas: CanvasImageSource | null } | null>(null);
  const showMask = (tool === 'eyedropper' || tool === 'auto') && pixels !== null && detectKey !== null;
  const areaTool = useApp(s => s.areaTool);
  const brushSize = useApp(s => s.brushSize);
  /** The brush stroke being painted (image px), shown before it is added. */
  const [brush, setBrush] = useState<Vec2[] | null>(null);
  const savedAreas = tool === 'auto' ? detect?.areas ?? null : null;
  const scale = viewport.scale;
  const areas = useMemo(() => (brush
    ? [...(savedAreas ?? []), { type: 'brush' as const, radius: brushSize / 2 / scale, points: brush }]
    : savedAreas), [brush, savedAreas, brushSize, scale]);
  const brushRadius = tool === 'auto' && areaTool === 'brush' ? brushSize / 2 : null;
  const overlay = showMask && mask?.key === detectKey && mask.pixels === pixels ? mask.canvas : null;
  /** Counts mask requests, so an answer that arrives after a newer request is dropped. */
  const maskRequest = useRef(0);
  /** Select/draw gesture in progress (the calibration drag keeps its own ref). */
  const gesture = useRef<Gesture | null>(null);
  const [box, setBox] = useState<{ a: Vec2; b: Vec2 } | null>(null);
  const spaceHeld = useRef(false);
  /** Touch pointers down; two of them pan and zoom, and cancel any gesture the first one began. */
  const touches = useRef(new Pinch());
  const pinching = useRef(false);
  const panFrom = useRef<Vec2 | null>(null);
  const [panning, setPanning] = useState(false);
  /**
   * Press on a calibration marker and where it started. It becomes a drag only after moving
   * DRAG_THRESHOLD px; a plain click while points are still missing places the next one there
   * instead (X1 and Y1 often share the origin). While dragging, the point sits exactly under the
   * cursor, so the loupe crosshair shows where it lands.
   */
  const drag = useRef<{ slot: CalSlot; start: Vec2; img: Vec2; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [overMarker, setOverMarker] = useState(false);

  // Follow the container's size.
  useEffect(() => {
    const canvas = canvasRef.current;
    const box = canvas?.parentElement;
    if (!canvas || !box) return;
    const ro = new ResizeObserver(entries => {
      const r = entries[0].contentRect;
      store.getState().setViewSize(Math.round(r.width), Math.round(r.height));
    });
    ro.observe(box);
    return () => ro.disconnect();
  }, [store]);

  useEffect(() => {
    const id = ++maskRequest.current;
    if (!showMask || !detectKey) return;
    void store.getState().requestMask().then(r => {
      if (id === maskRequest.current) setMask({ key: detectKey, pixels, canvas: r ? maskToCanvas(r.mask, r.width, r.height) : null });
    });
  }, [store, showMask, pixels, detectKey]);

  const autoPreview = useApp(s => s.autoPreview);
  const preview = useMemo(() => {
    if (!autoPreview) return null;
    const s = project.series.find(q => q.id === autoPreview.seriesId);
    return s ? { parts: autoPreview.parts, color: s.color } : null;
  }, [autoPreview, project]);
  const guideX = useApp(s => s.guideX);
  const guide = useMemo(() => (guideX === null ? null : guideLine(project, guideX)), [project, guideX]);

  // Backing store size and redraw on any change.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(viewSize.width * dpr);
    const h = Math.round(viewSize.height * dpr);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const frame = requestAnimationFrame(() => {
      const ctx = canvas.getContext('2d');
      // The select tool shows the saved calibration too, so its markers can be clicked to edit them.
      const calibration = calDraft ? { draft: calDraft, selected: selectedCal }
        : tool === 'select' && project.calibration ? { draft: draftFromCalibration(project.calibration), selected: null } : null;
      const active = project.series.find(q => q.id === activeSeriesId);
      const drawingColor = active?.color ?? PALETTE[project.series.length % PALETTE.length];
      const cursorScreen = cursor ? imageToScreen(viewport, cursor) : null;
      if (ctx) {
        drawScene(ctx, {
          width: viewSize.width, height: viewSize.height, dpr, viewport, image: decoded, overlay, calibration,
          project, selection, drawing, drawingColor, cursorScreen, box, areas, brushRadius, guide, preview,
        });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [viewport, decoded, viewSize, calDraft, selectedCal, project, selection, drawing, cursor, activeSeriesId, box, overlay, areas, brushRadius, tool, guide, preview]);

  // A finger lifted from the canvas must not also "click" what appears there next (a point placed
  // on lift opens a card under the finger): no compatibility mouse events or click for touches.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onTouchEnd = (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); };
    canvas.addEventListener('touchend', onTouchEnd, { passive: false });
    return () => canvas.removeEventListener('touchend', onTouchEnd);
  }, []);

  // Wheel zoom needs a non-passive listener to stop page scrolling.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      store.getState().zoomAt(local(canvas, e), wheelFactor(e.deltaY));
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [store]);

  // Space held = pan mode (ignored while typing or when Space activates a focused control).
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || isTextField(e.target) || isControl(e.target)) return;
      spaceHeld.current = true;
      e.preventDefault();
    };
    const up = (e: KeyboardEvent) => { if (e.code === 'Space') spaceHeld.current = false; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch') {
      touches.current.down(e.pointerId, local(e.currentTarget, e));
      if (touches.current.size >= 2) {
        if (!pinching.current) { pinching.current = true; endPointer(true); }
        store.getState().setTouchDown(false);
        return;
      }
      store.getState().setTouchDown(true);
    }
    if (e.button === MIDDLE || (e.button === 0 && spaceHeld.current)) {
      e.preventDefault();
      panFrom.current = local(e.currentTarget, e);
      setPanning(true);
      e.currentTarget.setPointerCapture?.(e.pointerId);
      return;
    }
    const s = store.getState();
    if (e.button !== 0 || !s.decoded) return;
    if (s.tool !== 'calibrate') { startGesture(e); return; }
    if (!s.calDraft) return;
    const screen = local(e.currentTarget, e);
    const img = screenToImage(s.viewport, screen);
    const hit = hitCalPoint(s.calDraft, s.viewport, screen);
    if (hit) {
      s.selectCal(hit);
      drag.current = { slot: hit, start: screen, img, moved: false };
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } else {
      s.placeCalPoint(snap(s, img, null));
    }
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = local(e.currentTarget, e);
    const s = store.getState();
    if (e.pointerType === 'touch') {
      const step = touches.current.move(e.pointerId, p);
      if (pinching.current) {
        if (step) { s.panBy(step.dx, step.dy); s.zoomAt(step.center, step.ratio); }
        return;
      }
    }
    if (panFrom.current) {
      s.panBy(p.x - panFrom.current.x, p.y - panFrom.current.y);
      panFrom.current = p;
    }
    const img = screenToImage(store.getState().viewport, p);
    const g = drag.current;
    if (g && !g.moved && Math.hypot(p.x - g.start.x, p.y - g.start.y) > DRAG_THRESHOLD) {
      g.moved = true;
      setDragging(true);
    }
    if (g?.moved) {
      s.moveCalPoint(g.slot, img);
    } else if (gesture.current) {
      moveGesture(p);
    } else if (!g) {
      const d = markerDraft(s);
      setOverMarker(d !== null && hitCalPoint(d, s.viewport, p) !== null);
    }
    s.setCursor(img);
  };
  const startGesture = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = store.getState();
    const screen = local(e.currentTarget, e);
    const img = screenToImage(s.viewport, screen);
    const tol = DRAG_THRESHOLD / s.viewport.scale;
    if (s.tool === 'eyedropper') { s.pickColor(img); return; }
    // Alt+click on a curve's body adds a control point there (select tool, or the curve tool between curves).
    if (e.altKey && (s.tool === 'select' || (s.tool === 'spline' && !s.drawing))) {
      const hit = hitTest(s.history.present, s.viewport, screen);
      if (hit?.kind === 'part') { s.insertControlAt(hit.key, img); return; }
    }
    if (s.tool === 'auto') {
      // Click picks the colour; a drag adds a rectangle or a brush stroke to the search area.
      gesture.current = s.areaTool === 'brush' ? { type: 'brush', start: screen, points: [img] } : { type: 'area', start: screen };
      e.currentTarget.setPointerCapture?.(e.pointerId);
      return;
    }
    // A drawing tool pressed on an existing point edits it instead of adding one (lines and curves
    // only between shapes: while one is being drawn, every click belongs to it).
    if (s.tool === 'point' || ((s.tool === 'line' || s.tool === 'spline') && !s.drawing)) {
      const hit = hitTest(s.history.present, s.viewport, screen);
      if (hit?.kind === 'vertex') { startMove(e, hit, screen, img); return; }
    }
    // A finger can still turn into a pinch, so on touch the point is placed when it lifts.
    if (e.pointerType === 'touch' && (s.tool === 'point' || s.tool === 'spline' || s.tool === 'line')) {
      gesture.current = { type: 'tap', start: screen };
      return;
    }
    if (s.tool === 'point' || s.tool === 'spline') { s.drawClick(snap(s, img, s.activeSeriesId), tol); return; }
    if (s.tool === 'freehand') {
      s.beginStroke(img);
      gesture.current = { type: 'freehand' };
      e.currentTarget.setPointerCapture?.(e.pointerId);
      return;
    }
    if (s.tool === 'line') {
      const first = !s.drawing;
      s.drawClick(snap(s, img, s.activeSeriesId), tol);
      if (first) gesture.current = { type: 'line', start: screen };
      return;
    }
    const hit = hitTest(s.history.present, s.viewport, screen);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (!hit) {
      // A calibration marker: switch to the calibrate tool with that point selected; dragging goes on.
      const d = markerDraft(s);
      const slot = d && !e.shiftKey ? hitCalPoint(d, s.viewport, screen) : null;
      if (slot) {
        s.editCalPoint(slot);
        drag.current = { slot, start: screen, img, moved: false };
        return;
      }
      gesture.current = { type: 'box', start: screen, add: e.shiftKey };
      return;
    }
    startMove(e, hit, screen, img);
  };
  /** Selects the pressed vertex or part (Shift toggles) and starts dragging the selection. */
  const startMove = (e: React.PointerEvent<HTMLCanvasElement>, hit: NonNullable<Hit>, screen: Vec2, img: Vec2) => {
    const s = store.getState();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const sel = selectionOf(hit);
    if (e.shiftKey) { s.select(sel, 'toggle'); return; }
    if (!isSelected(s.selection, hit)) s.select(sel, 'replace');
    const anchor = hit.kind === 'vertex' ? vertexPosition(s.history.present, hit.ref) : null;
    const seriesId = hit.kind === 'vertex' ? hit.ref.seriesId : hit.key.seriesId;
    gesture.current = { type: 'move', start: screen, startImg: img, anchor, seriesId, moved: false };
  };
  const moveGesture = (p: Vec2) => {
    const s = store.getState();
    const g = gesture.current;
    if (!g) return;
    if (g.type === 'freehand') { s.extendStroke(screenToImage(s.viewport, p), STROKE_STEP / s.viewport.scale); return; }
    if (g.type === 'box' || g.type === 'area') { setBox({ a: g.start, b: p }); return; }
    if (g.type === 'brush') {
      const img = screenToImage(s.viewport, p);
      const last = g.points[g.points.length - 1];
      if (Math.hypot(img.x - last.x, img.y - last.y) * s.viewport.scale >= BRUSH_STEP) g.points.push(img);
      if (g.points.length > 1 || Math.hypot(p.x - g.start.x, p.y - g.start.y) > DRAG_THRESHOLD) setBrush([...g.points]);
      return;
    }
    if (g.type !== 'move') return;
    if (!g.moved) {
      if (Math.hypot(p.x - g.start.x, p.y - g.start.y) <= DRAG_THRESHOLD) return;
      g.moved = true;
      s.beginMove();
      setDragging(true);
    }
    const img = screenToImage(s.viewport, p);
    const from = g.anchor ?? g.startImg;
    s.previewMove({ x: img.x - from.x, y: img.y - from.y });
  };
  const endGesture = (p: Vec2 | null, cancelled: boolean) => {
    const s = store.getState();
    const g = gesture.current;
    gesture.current = null;
    setBox(null);
    setBrush(null);
    setDragging(false);
    if (!g) return;
    if (g.type === 'freehand') {
      if (cancelled || !p) { s.cancelDrawing(); return; }
      const scale = s.viewport.scale;
      s.extendStroke(screenToImage(s.viewport, p), STROKE_STEP / scale);
      s.endStroke(STROKE_MIN_LENGTH / scale);
      return;
    }
    if (g.type === 'move') {
      if (!g.moved) return;
      if (cancelled) { s.cancelMove(); return; }
      if (p) {
        // A grabbed vertex lands on the line under it; the rest of the selection moves with it.
        const img = screenToImage(s.viewport, p);
        const to = g.anchor ? snap(s, img, g.seriesId) : img;
        const from = g.anchor ?? g.startImg;
        s.previewMove({ x: to.x - from.x, y: to.y - from.y });
      }
      s.endMove(VERTEX_HIT / s.viewport.scale);
      return;
    }
    if (cancelled || !p) return;
    if (g.type === 'area') {
      const a = screenToImage(s.viewport, g.start), b = screenToImage(s.viewport, p);
      if (Math.hypot(p.x - g.start.x, p.y - g.start.y) <= DRAG_THRESHOLD) s.pickColor(a);
      else s.addRectArea(a, b);
      return;
    }
    if (g.type === 'brush') {
      const moved = g.points.length > 1 || Math.hypot(p.x - g.start.x, p.y - g.start.y) > DRAG_THRESHOLD;
      if (!moved) { s.pickColor(g.points[0]); return; }
      s.addBrushArea(g.points, s.brushSize / 2 / s.viewport.scale);
      return;
    }
    if (g.type === 'tap') {
      // Touch: a point or control where the finger lifted; a line is tap-tap, or press-drag-lift.
      const to = snap(s, screenToImage(s.viewport, p), s.activeSeriesId);
      const tol = DRAG_THRESHOLD / s.viewport.scale;
      if (s.tool === 'line' && !s.drawing && Math.hypot(p.x - g.start.x, p.y - g.start.y) > DRAG_THRESHOLD) {
        s.drawClick(snap(s, screenToImage(s.viewport, g.start), s.activeSeriesId), tol);
      }
      s.drawClick(to, tol);
      return;
    }
    if (g.type === 'line') {
      if (Math.hypot(p.x - g.start.x, p.y - g.start.y) > DRAG_THRESHOLD && s.drawing) {
        s.drawClick(snap(s, screenToImage(s.viewport, p), s.activeSeriesId), DRAG_THRESHOLD / s.viewport.scale);
      }
      return;
    }
    if (Math.abs(p.x - g.start.x) <= DRAG_THRESHOLD && Math.abs(p.y - g.start.y) <= DRAG_THRESHOLD) {
      if (!g.add) s.clearSelection();
      return;
    }
    s.select({ parts: [], vertices: verticesInBox(s.history.present, s.viewport, g.start, p) }, g.add ? 'add' : 'replace');
  };

  /** A finger lifted: true when the lift belongs to a pinch (nothing else to finish). */
  const touchUp = (e: React.PointerEvent<HTMLCanvasElement>): boolean => {
    if (e.pointerType !== 'touch') return false;
    touches.current.up(e.pointerId);
    store.getState().setTouchDown(false);
    if (!pinching.current) return false;
    if (touches.current.size === 0) pinching.current = false;
    return true;
  };

  const endPointer = (cancelled = false, p: Vec2 | null = null) => {
    panFrom.current = null;
    setPanning(false);
    endGesture(p, cancelled);
    const g = drag.current;
    if (!g) return;
    drag.current = null;
    setDragging(false);
    const s = store.getState();
    if (g.moved) {
      if (!cancelled && p) s.moveCalPoint(g.slot, snap(s, screenToImage(s.viewport, p), null));
      s.commitCal();
    } else if (!cancelled && s.calDraft && nextSlot(s.calDraft)) s.placeCalPoint(snap(s, g.img, null));
  };

  return (
    <canvas
      ref={canvasRef}
      data-testid="main-canvas"
      tabIndex={0}
      role="img"
      aria-label={t('canvas.label', { tool: t(`toolbar.${tool}`) })}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', cursor: panning || dragging ? 'grabbing' : overMarker ? 'move' : 'crosshair', touchAction: 'none' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={e => touchUp(e) || endPointer(false, local(e.currentTarget, e))}
      onPointerCancel={e => touchUp(e) || endPointer(true)}
      onDoubleClick={e => {
        const s = store.getState();
        // The curve tool too, between curves (a double-click on the last control finishes a curve instead).
        if (s.tool !== 'select' && !(s.tool === 'spline' && !s.drawing)) return;
        const screen = local(e.currentTarget, e);
        const hit = hitTest(s.history.present, s.viewport, screen);
        if (hit?.kind !== 'part') return;
        s.insertControlAt(hit.key, screenToImage(s.viewport, screen));
      }}
      onPointerLeave={e => { if (e.pointerType !== 'touch') store.getState().setCursor(null); }}
      onAuxClick={e => e.preventDefault()}
    />
  );
}

/** Markers the pointer can grab: the draft in the calibrate tool, the saved calibration in the select tool. */
function markerDraft(s: { tool: string; calDraft: CalDraft | null; history: { present: { calibration: Calibration | null } } }): CalDraft | null {
  if (s.tool === 'calibrate') return s.calDraft;
  const cal = s.history.present.calibration;
  return s.tool === 'select' && cal ? draftFromCalibration(cal) : null;
}

type Gesture =
  | { type: 'freehand' }
  | { type: 'line'; start: Vec2 }
  | { type: 'tap'; start: Vec2 }
  | { type: 'box'; start: Vec2; add: boolean }
  | { type: 'area'; start: Vec2 }
  | { type: 'brush'; start: Vec2; points: Vec2[] }
  | { type: 'move'; start: Vec2; startImg: Vec2; anchor: Vec2 | null; seriesId: string; moved: boolean };

function selectionOf(hit: NonNullable<Hit>): Selection {
  return hit.kind === 'vertex' ? { parts: [], vertices: [hit.ref] } : { parts: [hit.key], vertices: [] };
}

/**
 * Whether pressing on `hit` drags the whole current selection. A vertex counts only when it was
 * selected itself: grabbing a handle of a selected part reshapes that part, it does not move it.
 */
function isSelected(sel: Selection, hit: NonNullable<Hit>): boolean {
  if (hit.kind === 'part') return sel.parts.some(k => k.seriesId === hit.key.seriesId && k.partId === hit.key.partId);
  const r = hit.ref;
  return sel.vertices.some(q => q.seriesId === r.seriesId && q.partId === r.partId && q.kind === r.kind && q.index === r.index);
}

function local(el: Element, e: { clientX: number; clientY: number }): Vec2 {
  const r = el.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
