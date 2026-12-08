import { useEffect, useRef, useState } from 'react';
import { nextSlot, type CalSlot } from '../core/calibrationDraft';
import type { Vec2 } from '../core/types';
import { useApp, useAppStore } from '../state/store';
import { isControl, isTextField } from '../ui/textField';
import { hitCalPoint } from './calibrationView';
import { drawScene } from './renderer';
import { screenToImage, wheelFactor } from './viewport';

const MIDDLE = 1;
const DRAG_THRESHOLD = 3;

export function CanvasView() {
  const store = useAppStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewport = useApp(s => s.viewport);
  const decoded = useApp(s => s.decoded);
  const viewSize = useApp(s => s.viewSize);
  const calDraft = useApp(s => s.calDraft);
  const selectedCal = useApp(s => s.selectedCal);
  const spaceHeld = useRef(false);
  const panFrom = useRef<Vec2 | null>(null);
  const [panning, setPanning] = useState(false);
  /**
   * Press on a calibration marker: the grab offset (point − cursor, image px) and where it started.
   * It becomes a drag only after moving DRAG_THRESHOLD px; a plain click while points are still
   * missing places the next one there instead (X1 and Y1 often share the origin).
   */
  const drag = useRef<{ slot: CalSlot; offset: Vec2; start: Vec2; img: Vec2; moved: boolean } | null>(null);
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
      const calibration = calDraft ? { draft: calDraft, selected: selectedCal } : null;
      if (ctx) drawScene(ctx, { width: viewSize.width, height: viewSize.height, dpr, viewport, image: decoded, calibration });
    });
    return () => cancelAnimationFrame(frame);
  }, [viewport, decoded, viewSize, calDraft, selectedCal]);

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
    if (e.button === MIDDLE || (e.button === 0 && spaceHeld.current)) {
      e.preventDefault();
      panFrom.current = local(e.currentTarget, e);
      setPanning(true);
      e.currentTarget.setPointerCapture?.(e.pointerId);
      return;
    }
    const s = store.getState();
    if (e.button !== 0 || s.tool !== 'calibrate' || !s.calDraft || !s.decoded) return;
    const screen = local(e.currentTarget, e);
    const img = screenToImage(s.viewport, screen);
    const hit = hitCalPoint(s.calDraft, s.viewport, screen);
    if (hit) {
      const p = s.calDraft.points[hit]!;
      s.selectCal(hit);
      drag.current = { slot: hit, offset: { x: p.x - img.x, y: p.y - img.y }, start: screen, img, moved: false };
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } else {
      s.placeCalPoint(img);
    }
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = local(e.currentTarget, e);
    const s = store.getState();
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
      s.moveCalPoint(g.slot, { x: img.x + g.offset.x, y: img.y + g.offset.y });
    } else if (!g) {
      const d = s.tool === 'calibrate' ? s.calDraft : null;
      setOverMarker(d !== null && hitCalPoint(d, s.viewport, p) !== null);
    }
    s.setCursor(img);
  };
  const endPointer = (cancelled = false) => {
    panFrom.current = null;
    setPanning(false);
    const g = drag.current;
    if (!g) return;
    drag.current = null;
    setDragging(false);
    const s = store.getState();
    if (g.moved) s.commitCal();
    else if (!cancelled && s.calDraft && nextSlot(s.calDraft)) s.placeCalPoint(g.img);
  };

  return (
    <canvas
      ref={canvasRef}
      data-testid="main-canvas"
      tabIndex={0}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', cursor: panning || dragging ? 'grabbing' : overMarker ? 'move' : 'crosshair', touchAction: 'none' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => endPointer()}
      onPointerCancel={() => endPointer(true)}
      onPointerLeave={() => store.getState().setCursor(null)}
      onAuxClick={e => e.preventDefault()}
    />
  );
}

function local(el: Element, e: { clientX: number; clientY: number }): Vec2 {
  const r = el.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
