import { createContext, createElement, useContext, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { DecodedImage } from '../canvas/imageInput';
import { fitToView, panBy, zoomAt, zoomTo, type Viewport } from '../canvas/viewport';
import {
  CAL_SLOTS, draftFromCalibration, parseNumber, draftToCalibration, emptyDraft, nextSlot, type CalDraft, type CalSlot,
} from '../core/calibrationDraft';
import {
  addPart, addSeries as addSeriesCmd, addSeriesWithParts, appendPoint, deletePart, deleteSeries as deleteSeriesCmd, deleteVertices,
  insertControl, joinEnds, movePoints, replaceControls, reversePart, setDetached, setSeriesDetect, setJointKind, setOrder, setPointPosition, splitJoint, sameCalibration, setCalibration, setN, setSeriesLocked as setSeriesLockedCmd,
  setSeriesProps as setSeriesPropsCmd, setPartHidden as setPartHiddenCmd,
} from '../core/commands';
import { createTransform } from '../core/calibration';
import {
  backgroundColor, colorDistance, DEFAULT_TOLERANCE, dominantColors, parseHex, pixelAt, snapToLine, toHex, type Rgb, type RgbaImage,
} from '../core/color';
import { createLocalColorEngine, type ColorEngine } from '../worker/colorEngine';
import { DEFAULT_EXTRACT_N, EXTRACT_N_MAX, EXTRACT_N_MIN } from '../core/detect';
import { controlCountFor, DEFAULT_SMOOTHING, fitControls, strokeLength } from '../core/freehand';
import { nearestOnSpline } from '../core/curveQuery';
import { hugLine } from '../core/hug';
import { findJoinTarget } from '../core/joinTarget';
import { JointError, jointAt } from '../core/joints';
import { apply, createHistory, redo, undo, type History } from '../core/history';
import { vertexPosition } from '../core/vertices';
import { MAX_DIGITS } from '../core/export';
import { hasWork } from '../core/project';
import { createProject, createSeries, lineOf, pointsOf, splineOf } from '../core/model';
import type { AxisScale, EndName, ExportSettings, ExtractMode, JointKind, PointRef, Project, Part, ProjectImage, Series, SortOrder, Vec2 } from '../core/types';
import {
  combineSelection, EMPTY_SELECTION, pruneSelection, selectionParts, selectionRefs, type PartKey, type Selection,
} from './selection';

export type { PartKey, Selection } from './selection';
export type Tool = 'select' | 'calibrate' | 'point' | 'line' | 'spline' | 'freehand' | 'eyedropper' | 'auto';
export type Drawing =
  | { tool: 'point'; partId: string }
  | { tool: 'line' | 'spline' | 'freehand'; points: Vec2[] }
  | null;

/** Colours given to new series, in order. */
export const PALETTE = ['#e8590c', '#1971c2', '#2f9e44', '#9c36b5', '#c92a2a', '#0c8599', '#f08c00', '#5f3dc4'] as const;
export const N_MIN = 2;
export const N_MAX = 1000;
export const DEFAULT_EXPORT: ExportSettings = { decimal: '.', digits: 6, layout: 'wide' };

/** The project as saved: the undoable project plus the export settings, which live outside the history. */
/** Whether closing would lose work not saved to a file. */
export function isDirty(s: Pick<AppState, 'history' | 'savedPresent'>): boolean {
  return hasWork(s.history.present) && s.history.present !== s.savedPresent;
}

export function currentProject(s: Pick<AppState, 'history' | 'exportSettings'>): Project {
  return { ...s.history.present, export: s.exportSettings };
}

export interface AppState {
  history: History;
  decoded: DecodedImage | null;
  viewport: Viewport;
  viewSize: { width: number; height: number };
  /** Cursor in image pixels; may lie outside the image. */
  cursor: Vec2 | null;
  /** Image point the loupe follows instead of the cursor: the point just nudged with an arrow key. Cleared when the pointer moves. */
  focus: Vec2 | null;
  /** i18n key of the message to show, if any. */
  error: string | null;
  /** The help dialog is open. */
  helpOpen: boolean;
  /** "Read at x" card open, and the x (data units) whose vertical guide line is drawn on the canvas. */
  /** A finger is down on the canvas (the loupe then sits above it). */
  touchDown: boolean;
  setTouchDown(down: boolean): void;
  /** On-screen arrow pad for nudging; on by default on touch screens. */
  nudgePad: boolean;
  setNudgePad(on: boolean): void;
  /** The series panel is open (it is a drawer on narrow screens). */
  panelOpen: boolean;
  /** Narrow screens: the cards at the bottom show only their titles, so the image is visible. */
  sheetsCollapsed: boolean;
  setSheetsCollapsed(collapsed: boolean): void;
  setPanelOpen(open: boolean): void;
  readXOpen: boolean;
  setReadXOpen(open: boolean): void;
  guideX: number | null;
  setGuideX(x: number | null): void;
  setHelpOpen(open: boolean): void;
  /** Index of the tutorial step on screen; null when the tutorial is closed. */
  tourStep: number | null;
  setTourStep(step: number | null): void;
  tool: Tool;
  /** The calibration being edited; non-null exactly while the calibrate tool is active. */
  calDraft: CalDraft | null;
  selectedCal: CalSlot | null;
  activeSeriesId: string | null;
  selection: Selection;
  drawing: Drawing;
  /** The image's pixels for colour tools; null when they could not be read. */
  pixels: RgbaImage | null;
  /** Most common colour of the image, for snapping without a picked colour. */
  background: Rgb | null;
  /** The image's main colours besides the background (at most 6), offered by the eyedropper. */
  palette: Rgb[];
  /** Makes `c` the active series' line colour, as the eyedropper does. */
  pickSwatch(c: Rgb): void;
  snapEnabled: boolean;
  toggleSnap(): void;
  /**
   * Where a dropped point lands: on the centre line of the nearest matching line within `radius`
   * image px, in the colour of series `seriesId` (or, without one, the colour standing out most from
   * the background). Unchanged when snapping is off, there are no pixels or nothing matches.
   */
  snapAt(p: Vec2, radius: number, seriesId: string | null): Vec2;
  /** Eyedropper: the pixel colour at `p` becomes the active series' line colour. */
  pickColor(p: Vec2): void;
  /** Tolerance (0–100) of the active series' line colour; a slider drag is one undo step. */
  setTolerance(t: number): void;
  /** How a drag in the auto tool adds to the search area. */
  areaTool: 'rect' | 'brush';
  setAreaTool(tool: 'rect' | 'brush'): void;
  /** Brush diameter in screen px. */
  brushSize: number;
  setBrushSize(size: number): void;
  /** Adds a rectangle, from two corners (image px, clipped to the image), to the active series' search area. */
  addRectArea(a: Vec2, b: Vec2): void;
  /** Adds a brush stroke (image px; `radius` image px each side) to the active series' search area. */
  addBrushArea(points: Vec2[], radius: number): void;
  removeLastArea(): void;
  clearAreas(): void;
  setExtractMode(mode: ExtractMode): void;
  setExtractN(n: number): void;
  /**
   * Runs auto extraction for the active series. What it finds is only a preview (drawn dashed, not in
   * the project) until addPreview adds it.
   */
  extract(): Promise<void>;
  /** The last extraction's parts, waiting to be added to `seriesId`. */
  autoPreview: { seriesId: string; parts: Part[] } | null;
  /** Adds the preview's parts to their series after the parts already there (one undo step) and selects them. */
  addPreview(): void;
  discardPreview(): void;
  /** What the last extraction found (`added` once its preview was added), and the project then current (the message shows while that is current). */
  extractResult: { count: number; present: Project; added?: boolean } | null;
  /**
   * Extracts every colour in `colors` into a series of its own (search area, mode and N from the active
   * series, else the defaults), one after another; all of them are one undo step. Colours that find
   * nothing get no series.
   */
  extractAll(colors: Rgb[]): Promise<void>;
  /** Progress of a running extractAll (null when none runs), and what the last one made or missed. */
  extractAllProgress: { done: number; total: number } | null;
  cancelExtractAll(): void;
  extractAllResult: { added: { name: string; color: string; count: number }[]; missed: string[] } | null;
  clearExtractAllResult(): void;
  /** How many pixels the last mask answer matched; null before the first one. */
  maskCount: number | null;
  /** Pixels matching the active series' line colour, or null when there is none. */
  requestMask(): Promise<{ mask: Uint8Array; count: number; width: number; height: number } | null>;
  /** Freehand smoothing 0–100: higher means fewer control points. */
  smoothing: number;
  /** Export settings; not part of the undo history. */
  exportSettings: ExportSettings;
  setExportSettings(patch: Partial<ExportSettings>): void;
  /** Replaces the work with a saved project. Nothing changes when it has no image or the image cannot be decoded. */
  loadProject(project: Project, opts?: { saved?: boolean }): Promise<void>;
  /** The project as last saved to (or opened from) a file; null when it never was. */
  savedPresent: Project | null;
  /** Records that the current project has just been saved to a file. */
  markSaved(): void;
  /** Closes the image and its work, back to the empty start screen. */
  closeImage(): void;
  loadImage(image: ProjectImage): Promise<void>;
  setViewSize(width: number, height: number): void;
  zoomAt(screen: Vec2, factor: number): void;
  zoomTo100(): void;
  zoomStep(dir: 1 | -1): void;
  panBy(dx: number, dy: number): void;
  fit(): void;
  setCursor(p: Vec2 | null): void;
  setError(key: string): void;
  clearError(): void;
  setTool(tool: Tool): void;
  /** Places the next missing calibration point; with all four placed, only clears the selection. */
  placeCalPoint(p: Vec2): void;
  /** Moves a point in the draft only (while dragging); call commitCal when done. */
  moveCalPoint(slot: CalSlot, p: Vec2): void;
  /** Moves the selected point by image pixels and commits. */
  nudgeCal(dx: number, dy: number): void;
  selectCal(slot: CalSlot | null): void;
  /** Switches to the calibrate tool with `slot` selected (a marker clicked in the select tool). */
  editCalPoint(slot: CalSlot): void;
  /** Edits a value's text in the draft only; call commitCal when done. */
  setCalValue(slot: CalSlot, text: string): void;
  setCalScale(axis: 'x' | 'y', scale: AxisScale): void;
  resetCal(): void;
  /** Writes the draft to the project when it is valid and differs from the current calibration. */
  commitCal(): void;
  undo(): void;
  redo(): void;
  /** Adds a series (name from the UI, or the default namer) with the next palette colour and makes it active. */
  addSeries(name?: string): void;
  setActiveSeries(id: string): void;
  setSeriesProps(id: string, props: Partial<Pick<Series, 'name' | 'color' | 'visible'>>): void;
  setSeriesLocked(id: string, locked: boolean): void;
  deleteSeries(id: string): void;
  /** A click of a drawing tool at image point `p`; `tol` is the image-pixel distance that counts as the same spot. */
  drawClick(p: Vec2, tol: number): void;
  finishDrawing(): void;
  /** Freehand: starts a stroke at `p` (image px). Only with the freehand tool. */
  beginStroke(p: Vec2): void;
  /** Adds `p` to the stroke unless it is within `minStep` image px of the last point. */
  extendStroke(p: Vec2, minStep: number): void;
  /** Turns the stroke into a spline of at most `controlCountFor(smoothing)` controls; a stroke shorter than `minLength` image px makes nothing. */
  endStroke(minLength: number): void;
  /** Sets the smoothing; the last stroke is refitted while nothing else has changed since it was drawn. */
  setSmoothing(level: number): void;
  cancelDrawing(): void;
  select(sel: Selection, mode: 'replace' | 'toggle' | 'add'): void;
  clearSelection(): void;
  beginMove(): void;
  previewMove(delta: Vec2): void;
  /** Ends the drag as one undo step; with `joinTol` (image px) a lone dragged end dropped near a free end also joins it. */
  endMove(joinTol?: number): void;
  cancelMove(): void;
  /** Moves the selection by image pixels; consecutive nudges of the same selection make one undo step. */
  nudgeSelection(dx: number, dy: number): void;
  deleteSelection(): void;
  /** Deletes one part (and its joints) as one undo step. */
  deletePartAt(key: PartKey): void;
  /** Hides or shows one part; a hidden part leaves the selection. */
  setPartHidden(key: PartKey, hidden: boolean): void;
  splitJointAt(key: PartKey, end: EndName): void;
  setJointKindAt(key: PartKey, end: EndName, kind: JointKind): void;
  /** Adds a control to the spline at the curve point nearest `p` (image px) and selects it. */
  insertControlAt(key: PartKey, p: Vec2): void;
  /** Detaching is immediate; re-attaching discards manual edits, so `confirmDiscard` (when given) may veto it. */
  setPartDetached(key: PartKey, on: boolean, confirmDiscard?: () => boolean): void;
  setSeriesOrder(seriesId: string, order: SortOrder): void;
  reverseParts(keys: PartKey[]): void;
  /** Sets x or y of one vertex from text: data coordinates when calibrated, image pixels otherwise. Invalid text changes nothing. */
  setVertexData(ref: PointRef, field: 'x' | 'y', text: string): void;
  setPartN(key: PartKey, n: number): void;
  stepN(dir: 1 | -1): void;
}

const ZOOM_STEP = 1.25;
/** Snapping looks for a line this many screen px around a dropped point. */
export const SNAP_RADIUS = 10;
/** A finished curve looks this far (screen px) for the line it should follow. */
const HUG_RADIUS = 2 * SNAP_RADIUS;
/** Snapped colours closer than this (0–100) count as the same line when choosing a curve's colour. */
const TARGET_GROUP = 15;
/** Search areas narrower than this (image px) are a slip of the mouse. */
const MIN_AREA = 3;
/** Brush diameter limits and default, screen px. */
export const BRUSH_MIN = 4;
export const BRUSH_MAX = 80;
const BRUSH_DEFAULT = 24;

const sameText = (a: string, b: string) => {
  const x = parseNumber(a), y = parseNumber(b);
  return x !== null && y !== null ? x === y : a.trim() === b.trim();
};
/** Whether two drafts describe the same calibration (values compared as numbers when both parse). */
function sameDraft(a: CalDraft, b: CalDraft): boolean {
  return a.scale.x === b.scale.x && a.scale.y === b.scale.y && CAL_SLOTS.every(sl => {
    const p = a.points[sl], q = b.points[sl];
    const samePoint = p === null || q === null ? p === q : p.x === q.x && p.y === q.y;
    return samePoint && sameText(a.values[sl], b.values[sl]);
  });
}

const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

export interface StoreDeps {
  decode: (dataUrl: string) => Promise<DecodedImage>;
  /** Name for the n-th automatically created series (1-based). */
  seriesName?: (n: number) => string;
  /** Reads the decoded image's pixels; may throw or return null (colour tools are then off). */
  readPixels?: (d: DecodedImage) => RgbaImage | null;
  colorEngine?: ColorEngine;
}

export function createAppStore(deps: StoreDeps): StoreApi<AppState> {
  const seriesName = deps.seriesName ?? (n => `Seri ${n}`);
  const engine = deps.colorEngine ?? createLocalColorEngine();
  /** Pixels and background of a freshly decoded image; also hands them to the colour engine. */
  const pixelState = (d: DecodedImage): { pixels: RgbaImage | null; background: Rgb | null; palette: Rgb[]; maskCount: null } => {
    let pixels: RgbaImage | null = null;
    try { pixels = deps.readPixels?.(d) ?? null; } catch { pixels = null; }
    if (!pixels) return { pixels: null, background: null, palette: [], maskCount: null };
    engine.setImage(pixels);
    const background = backgroundColor(pixels);
    return { pixels, background, palette: dominantColors(pixels, background), maskCount: null };
  };
  return createStore<AppState>()((set, get) => {
    /** Undo base and moved vertices of a drag in progress. */
    let move: { base: History; refs: PointRef[] } | null = null;
    /** The selection and project a nudge produced, so the next identical nudge can merge into it. */
    let lastNudge: { selection: Selection; present: Project } | null = null;
    /** The series and project the last colour edit produced, so a picker drag stays one undo step. */
    let lastColor: { id: string; present: Project } | null = null;
    /** The last freehand stroke, its part, and the project it produced, so the smoothing slider can refit it. */
    /** The active series when it has colour settings; otherwise warns and gives null. */
    const withDetect = (): Series | null => {
      const s = get().history.present.series.find(q => q.id === get().activeSeriesId);
      if (!s?.detect) { set({ error: 'error.noColor' }); return null; }
      return s;
    };
    /** The series and project the last tolerance edit produced, so a slider drag stays one undo step. */
    let lastTolerance: { id: string; present: Project } | null = null;
    let lastStroke: { points: Vec2[]; key: PartKey; present: Project } | null = null;
    /** Points of the half-drawn line or curve taken back with undo, newest last; redo puts them back. */
    let drawingRedo: Vec2[] = [];
    let allRun: { cancelled: boolean } | null = null;

    const commit = (fn: (p: Project) => Project) => {
      const history = apply(get().history, fn);
      if (history !== get().history) set({ history, selection: pruneSelection(history.present, get().selection) });
    };
    /**
     * The series to draw into: the active one, or a new one (added by `prep` in the same undo step
     * as the drawn part). Null, with an error set, when it is locked or hidden.
     */
    const drawTarget = (): { s: Series; prep: (p: Project) => Project } | null => {
      const p = get().history.present;
      const existing = p.series.find(q => q.id === get().activeSeriesId);
      if (!existing) {
        const s = createSeries(seriesName(p.series.length + 1), PALETTE[p.series.length % PALETTE.length]);
        return { s, prep: q => addSeriesCmd(q, s) };
      }
      if (existing.locked) { set({ error: 'error.seriesLocked' }); return null; }
      if (!existing.visible) { set({ error: 'error.seriesHidden' }); return null; }
      return { s: existing, prep: q => q };
    };
    const addAndSelect = (t: { s: Series; prep: (p: Project) => Project }, part: Parameters<typeof addPart>[2]) => {
      commit(p => addPart(t.prep(p), t.s.id, part));
      set({ activeSeriesId: t.s.id, selection: { parts: [{ seriesId: t.s.id, partId: part.id }], vertices: [] }, drawing: null });
    };
    const restore = (history: History) => {
      if (history === get().history) return;
      lastStroke = null;
      const active = get().activeSeriesId;
      // The point tool keeps adding to its part as long as that part survives the step.
      const d = get().drawing;
      const keep = d?.tool === 'point' && history.present.series.some(q => q.parts.some(x => x.id === d.partId));
      drawingRedo = [];
      set({
        history,
        calDraft: get().calDraft ? draftFromCalibration(history.present.calibration) : null,
        selectedCal: null,
        drawing: keep ? d : null,
        selection: pruneSelection(history.present, get().selection),
        activeSeriesId: history.present.series.some(q => q.id === active) ? active : history.present.series[0]?.id ?? null,
      });
    };
    /**
     * The one line colour a whole curve snaps to: the series' picked colour, else the colour most of
     * its controls snap to (so the curve cannot jump to another line where two lines cross).
     */
    const curveTarget = (controls: Vec2[], seriesId: string, radius: number): Rgb | null => {
      const { pixels } = get();
      const detect = get().history.present.series.find(q => q.id === seriesId)?.detect;
      if (detect) return parseHex(detect.color);
      if (!pixels) return null;
      const groups: { c: Rgb; n: number }[] = [];
      for (const p of controls) {
        const q = get().snapAt(p, radius, null);
        const c = q === p ? null : pixelAt(pixels, q.x, q.y);
        if (!c) continue;
        const g = groups.find(x => colorDistance(x.c, c) < TARGET_GROUP);
        if (g) g.n++; else groups.push({ c, n: 1 });
      }
      return groups.sort((a, b) => b.n - a.n)[0]?.c ?? null;
    };
    /** With snapping on, the controls moved onto the line and refined until the curve follows it. */
    const hugged = (controls: Vec2[], seriesId: string): Vec2[] => {
      const { snapEnabled, pixels, background } = get();
      if (!snapEnabled || !pixels || !background) return controls;
      const r = HUG_RADIUS / get().viewport.scale;
      const target = curveTarget(controls, seriesId, SNAP_RADIUS / get().viewport.scale);
      if (!target) return controls;
      const tolerance = get().history.present.series.find(q => q.id === seriesId)?.detect?.tolerance ?? DEFAULT_TOLERANCE;
      return hugLine(controls, (p, radius) => snapToLine(pixels, p, { target, tolerance, radius, background }), { reach: r });
    };
    const samePoints = (a: Vec2[], b: Vec2[]) => a.length === b.length && a.every((p, i) => p.x === b[i].x && p.y === b[i].y);
    const center = (): Vec2 => ({ x: get().viewSize.width / 2, y: get().viewSize.height / 2 });
    return {
      history: createHistory(createProject()),
      decoded: null,
      viewport: { scale: 1, offsetX: 0, offsetY: 0 },
      viewSize: { width: 0, height: 0 },
      cursor: null,
      focus: null,
      error: null,
      tool: 'select',
      calDraft: null,
      selectedCal: null,
      activeSeriesId: null,
      selection: EMPTY_SELECTION,
      drawing: null,
      exportSettings: DEFAULT_EXPORT,
      smoothing: DEFAULT_SMOOTHING,
      pixels: null,
      background: null,
      palette: [],
      snapEnabled: false,
      maskCount: null,
      helpOpen: false,
      readXOpen: false,
      panelOpen: false,
      sheetsCollapsed: false,
      touchDown: false,
      nudgePad: typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches,
      guideX: null,
      savedPresent: null,
      areaTool: 'rect',
      brushSize: BRUSH_DEFAULT,
      setHelpOpen(open) { set({ helpOpen: open }); },
      setReadXOpen(open) { set(open ? { readXOpen: true } : { readXOpen: false, guideX: null }); },
      setPanelOpen(open) { set({ panelOpen: open }); },
      setSheetsCollapsed(collapsed) { set({ sheetsCollapsed: collapsed }); },
      setTouchDown(down) { set({ touchDown: down }); },
      setNudgePad(on) { set({ nudgePad: on }); },
      setGuideX(x) { set({ guideX: x }); },
      tourStep: null,
      setTourStep(step) { set({ tourStep: step }); },
      extractResult: null,
      autoPreview: null,
      extractAllProgress: null,
      extractAllResult: null,

      toggleSnap() { set({ snapEnabled: !get().snapEnabled }); },
      snapAt(pt, radius, seriesId) {
        const { snapEnabled, pixels, background } = get();
        if (!snapEnabled || !pixels || !background) return pt;
        const detect = seriesId ? get().history.present.series.find(q => q.id === seriesId)?.detect : undefined;
        const target = detect ? parseHex(detect.color) : null;
        const q = snapToLine(pixels, pt, { target, tolerance: detect?.tolerance ?? DEFAULT_TOLERANCE, radius, background });
        return q ?? pt;
      },
      pickColor(pt) {
        const pixels = get().pixels;
        if (!pixels) { set({ error: 'error.noPixels' }); return; }
        const c = pixelAt(pixels, pt.x, pt.y);
        if (c) get().pickSwatch(c);
      },
      pickSwatch(c) {
        const t = drawTarget();
        if (!t) return;
        const detect = { color: toHex(c), tolerance: t.s.detect?.tolerance ?? DEFAULT_TOLERANCE };
        commit(p => setSeriesDetect(t.prep(p), t.s.id, detect));
        lastTolerance = null;
        set({ activeSeriesId: t.s.id });
      },
      setTolerance(level) {
        if (!Number.isFinite(level)) return;
        const id = get().activeSeriesId;
        const s = get().history.present.series.find(q => q.id === id);
        if (!id || !s?.detect) return;
        const detect = { ...s.detect, tolerance: Math.min(100, Math.max(0, Math.round(level))) };
        const history = get().history;
        if (lastTolerance?.id === id && lastTolerance.present === history.present) {
          const present = setSeriesDetect(history.present, id, detect);
          set({ history: { ...history, present, future: [] } });
          lastTolerance = { id, present };
          return;
        }
        commit(p => setSeriesDetect(p, id, detect));
        lastTolerance = get().history === history ? null : { id, present: get().history.present };
      },
      setAreaTool(tool) { set({ areaTool: tool }); },
      setBrushSize(size) {
        if (Number.isFinite(size)) set({ brushSize: Math.min(BRUSH_MAX, Math.max(BRUSH_MIN, Math.round(size))) });
      },
      addRectArea(a, b) {
        const { decoded } = get();
        const s = withDetect();
        if (!decoded || !s?.detect) return;
        const x0 = Math.max(0, Math.min(a.x, b.x)), x1 = Math.min(decoded.width, Math.max(a.x, b.x));
        const y0 = Math.max(0, Math.min(a.y, b.y)), y1 = Math.min(decoded.height, Math.max(a.y, b.y));
        if (x1 - x0 < MIN_AREA || y1 - y0 < MIN_AREA) return;
        const areas = [...(s.detect.areas ?? []), { type: 'rect' as const, x: x0, y: y0, width: x1 - x0, height: y1 - y0 }];
        commit(p => setSeriesDetect(p, s.id, { areas }));
      },
      addBrushArea(points, radius) {
        const s = withDetect();
        if (!get().decoded || !s?.detect || points.length === 0 || !(radius > 0)) return;
        const areas = [...(s.detect.areas ?? []), { type: 'brush' as const, radius, points: points.map(q => ({ x: q.x, y: q.y })) }];
        commit(p => setSeriesDetect(p, s.id, { areas }));
      },
      removeLastArea() {
        const s = withDetect();
        const areas = s?.detect?.areas;
        if (s && areas?.length) commit(p => setSeriesDetect(p, s.id, { areas: areas.slice(0, -1) }));
      },
      clearAreas() {
        const s = withDetect();
        if (s?.detect?.areas?.length) commit(p => setSeriesDetect(p, s.id, { areas: [] }));
      },
      setExtractMode(mode) {
        const s = withDetect();
        if (s) commit(p => setSeriesDetect(p, s.id, { mode }));
      },
      setExtractN(n) {
        const s = withDetect();
        if (!s || !Number.isFinite(n)) return;
        commit(p => setSeriesDetect(p, s.id, { n: Math.min(EXTRACT_N_MAX, Math.max(EXTRACT_N_MIN, Math.round(n))) }));
      },
      async extract() {
        const pixels = get().pixels;
        if (!pixels) { set({ error: 'error.noPixels' }); return; }
        const s = withDetect();
        if (!s?.detect) return;
        if (s.locked) { set({ error: 'error.seriesLocked' }); return; }
        if (!s.visible) { set({ error: 'error.seriesHidden' }); return; }
        const d = s.detect;
        const r = await engine.extract({
          color: parseHex(d.color)!, tolerance: d.tolerance, areas: d.areas ?? [], mode: d.mode ?? 'curve', n: d.n ?? DEFAULT_EXTRACT_N,
        });
        // Drop the answer if the image or the settings changed while it was computed.
        const now = get().history.present.series.find(q => q.id === s.id);
        if (!r || get().pixels !== pixels || !now?.detect || now.detect !== d) return;
        const parts = r.parts.map(pts => (r.kind === 'splines' ? splineOf(pts) : pointsOf(pts)));
        set({
          autoPreview: parts.length > 0 ? { seriesId: s.id, parts } : null,
          extractResult: { count: parts.length, present: get().history.present },
        });
      },
      addPreview() {
        const pv = get().autoPreview;
        if (!pv) return;
        const s = get().history.present.series.find(q => q.id === pv.seriesId);
        if (!s) { set({ autoPreview: null }); return; }
        if (s.locked) { set({ error: 'error.seriesLocked' }); return; }
        commit(p => pv.parts.reduce((acc, part) => addPart(acc, s.id, part), p));
        set({
          autoPreview: null,
          activeSeriesId: s.id,
          selection: { parts: pv.parts.map(q => ({ seriesId: s.id, partId: q.id })), vertices: [] },
          extractResult: { count: pv.parts.length, present: get().history.present, added: true },
        });
      },
      discardPreview() { set({ autoPreview: null, extractResult: null }); },
      async extractAll(colors) {
        const pixels = get().pixels;
        if (!pixels) { set({ error: 'error.noPixels' }); return; }
        if (colors.length === 0 || get().extractAllProgress) return;
        const base = get().history.present.series.find(q => q.id === get().activeSeriesId)?.detect;
        const shared = {
          tolerance: base?.tolerance ?? DEFAULT_TOLERANCE, areas: base?.areas ?? [], mode: base?.mode ?? ('curve' as const), n: base?.n ?? DEFAULT_EXTRACT_N,
        };
        const run = { cancelled: false };
        allRun = run;
        set({ extractAllProgress: { done: 0, total: colors.length }, extractAllResult: null });
        const found: { color: string; parts: Part[] }[] = [];
        const missed: string[] = [];
        for (const c of colors) {
          const r = await engine.extract({ color: c, tolerance: shared.tolerance, areas: shared.areas, mode: shared.mode, n: shared.n });
          if (run.cancelled || get().pixels !== pixels) break;
          const parts = r ? r.parts.map(pts => (r.kind === 'splines' ? splineOf(pts) : pointsOf(pts))) : [];
          if (parts.length === 0) missed.push(toHex(c)); else found.push({ color: toHex(c), parts });
          set({ extractAllProgress: { done: found.length + missed.length, total: colors.length } });
        }
        allRun = null;
        set({ extractAllProgress: null });
        if (run.cancelled || get().pixels !== pixels) return;
        const added: { name: string; color: string; count: number }[] = [];
        if (found.length > 0) {
          commit(p => found.reduce((acc, f) => {
            const idx = acc.series.length;
            const s = createSeries(seriesName(idx + 1), PALETTE[idx % PALETTE.length]);
            added.push({ name: s.name, color: f.color, count: f.parts.length });
            return addSeriesWithParts(acc, { ...s, detect: { color: f.color, tolerance: shared.tolerance, areas: shared.areas, mode: shared.mode, n: shared.n } }, f.parts);
          }, p));
          const last = get().history.present.series[get().history.present.series.length - 1];
          set({ activeSeriesId: last.id, selection: { parts: last.parts.map(q => ({ seriesId: last.id, partId: q.id })), vertices: [] } });
        }
        set({ extractAllResult: { added, missed } });
      },
      cancelExtractAll() { if (allRun) allRun.cancelled = true; },
      clearExtractAllResult() { set({ extractAllResult: null }); },
      async requestMask() {
        const { pixels, activeSeriesId } = get();
        const detect = get().history.present.series.find(q => q.id === activeSeriesId)?.detect;
        const color = detect && parseHex(detect.color);
        if (!pixels || !detect || !color) return null;
        const r = await engine.mask(color, detect.tolerance);
        if (!r) return null;
        if (get().pixels === pixels) set({ maskCount: r.count });
        return { ...r, width: pixels.width, height: pixels.height };
      },

      setExportSettings(patch) {
        const cur = get().exportSettings;
        const next = { ...cur, ...patch };
        const d = patch.digits;
        if (d !== undefined) next.digits = Number.isInteger(d) ? Math.min(MAX_DIGITS, Math.max(0, d)) : cur.digits;
        if (next.decimal === cur.decimal && next.digits === cur.digits && next.layout === cur.layout) return;
        set({ exportSettings: next });
      },
      async loadProject(project, opts = {}) {
        if (!project.image) { set({ error: 'error.noProjectImage' }); return; }
        let decoded: DecodedImage;
        try {
          decoded = await deps.decode(project.image.dataUrl);
        } catch {
          set({ error: 'error.decodeFailed' });
          return;
        }
        const { width, height } = get().viewSize;
        set({
          ...pixelState(decoded),
          history: createHistory(project),
          savedPresent: opts.saved === false ? null : project,
          exportSettings: project.export,
          decoded,
          viewport: fitToView(decoded.width, decoded.height, width, height),
          cursor: null,
          focus: null,
          error: null,
          tool: 'select',
          calDraft: null,
          selectedCal: null,
          activeSeriesId: project.series[0]?.id ?? null,
          selection: EMPTY_SELECTION,
          drawing: null,
        });
      },
      async loadImage(image) {
        let decoded: DecodedImage;
        try {
          decoded = await deps.decode(image.dataUrl);
        } catch {
          set({ error: 'error.decodeFailed' });
          return;
        }
        const { width, height } = get().viewSize;
        set({
          ...pixelState(decoded),
          history: createHistory({ ...createProject(), image }),
          savedPresent: null,
          decoded,
          viewport: fitToView(decoded.width, decoded.height, width, height),
          cursor: null,
          focus: null,
          error: null,
          tool: 'calibrate',
          calDraft: emptyDraft(),
          selectedCal: null,
          activeSeriesId: null,
          selection: EMPTY_SELECTION,
          drawing: null,
        });
      },
      setViewSize(width, height) {
        const v = get().viewSize;
        if (v.width !== width || v.height !== height) set({ viewSize: { width, height } });
      },
      zoomAt(screen, factor) { set({ viewport: zoomAt(get().viewport, screen, factor) }); },
      zoomTo100() { set({ viewport: zoomTo(get().viewport, center(), 1) }); },
      zoomStep(dir) { set({ viewport: zoomAt(get().viewport, center(), dir > 0 ? ZOOM_STEP : 1 / ZOOM_STEP) }); },
      panBy(dx, dy) { set({ viewport: panBy(get().viewport, dx, dy) }); },
      fit() {
        const d = get().decoded;
        if (!d) return;
        const { width, height } = get().viewSize;
        set({ viewport: fitToView(d.width, d.height, width, height) });
      },
      markSaved() { set({ savedPresent: get().history.present }); },
      closeImage() {
        lastStroke = null;
        lastNudge = null;
        lastColor = null;
        lastTolerance = null;
        move = null;
        drawingRedo = [];
        set({
          history: createHistory(createProject()),
          exportSettings: DEFAULT_EXPORT,
          decoded: null,
          pixels: null,
          background: null,
          palette: [],
          maskCount: null,
          extractResult: null,
          autoPreview: null,
          extractAllProgress: null,
          extractAllResult: null,
          viewport: { scale: 1, offsetX: 0, offsetY: 0 },
          cursor: null,
          focus: null,
          error: null,
          tool: 'select',
          calDraft: null,
          selectedCal: null,
          activeSeriesId: null,
          selection: EMPTY_SELECTION,
          drawing: null,
          savedPresent: null,
        });
      },
      setCursor(p) { set({ cursor: get().decoded ? p : null, focus: null }); },
      setError(key) { set({ error: key }); },
      clearError() { set({ error: null }); },

      setTool(tool) {
        if (tool === get().tool) return;
        lastStroke = null;
        drawingRedo = [];
        set({
          autoPreview: null,
          tool,
          focus: null,
          drawing: null,
          calDraft: tool === 'calibrate' ? draftFromCalibration(get().history.present.calibration) : null,
          selectedCal: null,
        });
      },
      placeCalPoint(p) {
        const d = get().calDraft;
        if (!d) return;
        const slot = nextSlot(d);
        if (!slot) { set({ selectedCal: null }); return; }
        set({ calDraft: { ...d, points: { ...d.points, [slot]: p } }, selectedCal: slot });
        get().commitCal();
      },
      moveCalPoint(slot, p) {
        const d = get().calDraft;
        if (!d || !d.points[slot]) return;
        set({ calDraft: { ...d, points: { ...d.points, [slot]: p } } });
      },
      nudgeCal(dx, dy) {
        const { calDraft: d, selectedCal: slot } = get();
        const q = d && slot ? d.points[slot] : null;
        if (!slot || !q) return;
        const to = { x: q.x + dx, y: q.y + dy };
        get().moveCalPoint(slot, to);
        set({ focus: to });
        get().commitCal();
      },
      selectCal(slot) { set({ selectedCal: slot }); },
      editCalPoint(slot) {
        get().setTool('calibrate');
        if (get().calDraft?.points[slot]) set({ selectedCal: slot });
      },
      setCalValue(slot, text) {
        const d = get().calDraft;
        if (d) set({ calDraft: { ...d, values: { ...d.values, [slot]: text } } });
      },
      setCalScale(axis, scale) {
        const d = get().calDraft;
        if (!d) return;
        set({ calDraft: { ...d, scale: { ...d.scale, [axis]: scale } } });
        get().commitCal();
      },
      resetCal() {
        if (!get().calDraft) return;
        set({
          calDraft: emptyDraft(),
          selectedCal: null,
          history: apply(get().history, p => setCalibration(p, null)),
        });
      },
      commitCal() {
        const d = get().calDraft;
        if (!d) return;
        const r = draftToCalibration(d);
        if (!r.ok || sameCalibration(r.cal, get().history.present.calibration)) return;
        set({ history: apply(get().history, p => setCalibration(p, r.cal)) });
      },
      addSeries(name) {
        const p = get().history.present;
        const s = createSeries(name ?? seriesName(p.series.length + 1), PALETTE[p.series.length % PALETTE.length]);
        commit(q => addSeriesCmd(q, s));
        set({ activeSeriesId: s.id, drawing: null });
      },
      setActiveSeries(id) {
        if (id !== get().activeSeriesId) set({ activeSeriesId: id, drawing: null });
      },
      setSeriesProps(id, props) {
        const history = get().history;
        const colorOnly = props.color !== undefined && Object.keys(props).length === 1;
        if (colorOnly && lastColor?.id === id && lastColor.present === history.present) {
          const present = setSeriesPropsCmd(history.present, id, props);
          set({ history: { ...history, present, future: [] } });
          lastColor = { id, present };
          return;
        }
        commit(p => setSeriesPropsCmd(p, id, props));
        lastColor = colorOnly ? { id, present: get().history.present } : null;
      },
      setSeriesLocked(id, locked) { commit(p => setSeriesLockedCmd(p, id, locked)); },
      deleteSeries(id) {
        commit(p => deleteSeriesCmd(p, id));
        if (get().activeSeriesId === id) set({ activeSeriesId: get().history.present.series[0]?.id ?? null, drawing: null });
      },

      drawClick(pt, tol) {
        const tool = get().tool;
        if (tool !== 'point' && tool !== 'line' && tool !== 'spline') return;
        const d = get().drawing;
        if (tool === 'point') {
          const t = drawTarget();
          if (!t) return;
          const s = t.s;
          const cur = d?.tool === 'point' ? s.parts.find(q => q.id === d.partId) : undefined;
          if (d?.tool === 'point' && cur?.type === 'points') {
            const last = cur.points[cur.points.length - 1];
            if (last && dist(pt, last) < tol) return;   // a double-click must not duplicate the point
            commit(p => appendPoint(p, s.id, d.partId, pt));
            // Only the new point is selected, so the arrow keys fine-tune it alone.
            set({ selection: { parts: [], vertices: [{ seriesId: s.id, partId: d.partId, kind: 'point', index: cur.points.length }] } });
          } else {
            const part = pointsOf([pt]);
            addAndSelect(t, part);
            set({
              drawing: { tool: 'point', partId: part.id },
              selection: { parts: [], vertices: [{ seriesId: s.id, partId: part.id, kind: 'point', index: 0 }] },
            });
          }
          return;
        }
        drawingRedo = [];
        if (!d || d.tool !== tool) { set({ drawing: { tool, points: [pt] } }); return; }
        const last = d.points[d.points.length - 1];
        if (dist(pt, last) < tol) {
          if (tool === 'spline') get().finishDrawing();
          return;
        }
        if (tool === 'line') {
          const t = drawTarget();
          if (!t) return;
          addAndSelect(t, lineOf(d.points[0], pt));
          return;
        }
        set({ drawing: { tool, points: [...d.points, pt] } });
      },
      finishDrawing() {
        const d = get().drawing;
        drawingRedo = [];
        if (d?.tool === 'spline' && d.points.length >= 2) {
          const t = drawTarget();
          if (!t) return;
          // One undo step per control: the first two make the curve, each later one is added on its own.
          const part = splineOf(d.points.slice(0, 2));
          addAndSelect(t, part);
          for (let k = 3; k <= d.points.length; k++) {
            const controls = d.points.slice(0, k);
            commit(p => replaceControls(p, t.s.id, part.id, controls));
          }
          // Snapping makes the whole curve follow the line, as one more step.
          const h = hugged(d.points, t.s.id);
          if (!samePoints(h, d.points)) commit(p => replaceControls(p, t.s.id, part.id, h));
          return;
        }
        set({ drawing: null });
      },
      beginStroke(p) {
        if (get().tool !== 'freehand' || get().drawing?.tool === 'freehand') return;
        set({ drawing: { tool: 'freehand', points: [p] } });
      },
      extendStroke(p, minStep) {
        const d = get().drawing;
        if (d?.tool !== 'freehand') return;
        if (dist(p, d.points[d.points.length - 1]) <= minStep) return;
        set({ drawing: { tool: 'freehand', points: [...d.points, p] } });
      },
      endStroke(minLength) {
        const d = get().drawing;
        if (d?.tool !== 'freehand') return;
        set({ drawing: null });
        const controls = strokeLength(d.points) < minLength ? [] : fitControls(d.points, controlCountFor(get().smoothing));
        if (controls.length < 2) return;
        const t = drawTarget();
        if (!t) return;
        const part = splineOf(hugged(controls, t.s.id));
        addAndSelect(t, part);
        lastStroke = { points: d.points, key: { seriesId: t.s.id, partId: part.id }, present: get().history.present };
      },
      setSmoothing(level) {
        if (!Number.isFinite(level)) return;
        set({ smoothing: Math.min(100, Math.max(0, Math.round(level))) });
        const h = get().history;
        if (!lastStroke || lastStroke.present !== h.present) return;
        const fitted = fitControls(lastStroke.points, controlCountFor(get().smoothing));
        if (fitted.length < 2) return;
        const controls = hugged(fitted, lastStroke.key.seriesId);
        const present = replaceControls(h.present, lastStroke.key.seriesId, lastStroke.key.partId, controls);
        if (present === h.present) return;
        set({ history: { ...h, present, future: [] } });
        lastStroke = { ...lastStroke, present };
      },
      cancelDrawing() {
        drawingRedo = [];
        if (get().drawing) set({ drawing: null });
      },

      select(sel, mode) {
        const p = get().history.present;
        set({ selection: pruneSelection(p, combineSelection(get().selection, sel, mode)) });
      },
      clearSelection() { set({ selection: EMPTY_SELECTION, focus: null }); },
      beginMove() {
        move = { base: get().history, refs: selectionRefs(get().history.present, get().selection) };
      },
      previewMove(delta) {
        if (!move) return;
        const base = move.base;
        set({ history: { ...base, present: movePoints(base.present, move.refs, delta) } });
      },
      endMove(joinTol) {
        if (!move) return;
        const { base, refs } = move;
        let present = get().history.present;
        move = null;
        if (joinTol !== undefined && refs.length === 1) {
          const hit = findJoinTarget(present, refs[0], joinTol);
          if (hit) {
            try { present = joinEnds(present, refs[0].seriesId, hit.target, hit.moving, 'corner'); } catch (e) {
              if (!(e instanceof JointError)) throw e;
            }
          }
        }
        set({ history: present === base.present ? base : apply(base, () => present) });
      },
      cancelMove() {
        if (!move) return;
        set({ history: move.base });
        move = null;
      },
      nudgeSelection(dx, dy) {
        const { history, selection } = get();
        const refs = selectionRefs(history.present, selection);
        if (refs.length === 0) return;
        const merge = lastNudge !== null && lastNudge.selection === selection && lastNudge.present === history.present;
        const next = merge
          ? { ...history, present: movePoints(history.present, refs, { x: dx, y: dy }), future: [] }
          : apply(history, p => movePoints(p, refs, { x: dx, y: dy }));
        lastNudge = { selection, present: next.present };
        set({ history: next, focus: vertexPosition(next.present, refs[0]) });
      },
      deleteSelection() {
        const sel = pruneSelection(get().history.present, get().selection);
        if (sel.parts.length === 0 && sel.vertices.length === 0) return;
        commit(p => sel.parts.reduce((q, k) => deletePart(q, k.seriesId, k.partId), deleteVertices(p, sel.vertices)));
        set({ selection: EMPTY_SELECTION });
      },
      deletePartAt(key) {
        const s = get().history.present.series.find(q => q.id === key.seriesId);
        if (!s?.parts.some(q => q.id === key.partId)) return;
        if (s.locked) { set({ error: 'error.seriesLocked' }); return; }
        commit(p => deletePart(p, key.seriesId, key.partId));
      },
      setPartHidden(key, hidden) {
        const s = get().history.present.series.find(q => q.id === key.seriesId);
        if (!s?.parts.some(q => q.id === key.partId)) return;
        commit(p => setPartHiddenCmd(p, key.seriesId, key.partId, hidden));
      },
      splitJointAt(key, end) {
        const s = get().history.present.series.find(q => q.id === key.seriesId);
        const joint = s && jointAt(s, [key.partId, end]);
        if (!s || !joint) return;
        commit(p => splitJoint(p, key.seriesId, s.joints.indexOf(joint)));
      },
      setJointKindAt(key, end, kind) {
        const s = get().history.present.series.find(q => q.id === key.seriesId);
        const joint = s && jointAt(s, [key.partId, end]);
        if (!s || !joint || joint.kind === kind) return;
        try {
          commit(p => setJointKind(p, key.seriesId, s.joints.indexOf(joint), kind));
        } catch (e) {
          if (!(e instanceof JointError)) throw e;
          set({ error: 'error.jointNotAllowed' });
        }
      },
      insertControlAt(key, pt) {
        const s = get().history.present.series.find(q => q.id === key.seriesId);
        const hit = s && nearestOnSpline(s, key.partId, pt);
        if (!s || !hit) return;
        const before = get().history;
        commit(p => insertControl(p, key.seriesId, key.partId, hit.index, hit.point));
        if (get().history === before) return;
        set({ selection: { parts: [], vertices: [{ seriesId: key.seriesId, partId: key.partId, kind: 'control', index: hit.index + 1 }] } });
      },
      setPartDetached(key, on, confirmDiscard) {
        const part = get().history.present.series.find(q => q.id === key.seriesId)?.parts.find(q => q.id === key.partId);
        if (!part || part.type === 'points' || (part.detached !== null) === on) return;
        if (!on && confirmDiscard && !confirmDiscard()) return;
        commit(p => setDetached(p, key.seriesId, key.partId, on));
      },
      setSeriesOrder(seriesId, order) { commit(p => setOrder(p, seriesId, order)); },
      reverseParts(keys) { commit(p => keys.reduce((q, k) => reversePart(q, k.seriesId, k.partId), p)); },
      setVertexData(ref, field, text) {
        const p = get().history.present;
        const cur = vertexPosition(p, ref);
        const value = parseNumber(text);
        if (!cur || value === null) return;
        let pos: Vec2;
        if (p.calibration) {
          const t = createTransform(p.calibration);
          const d = t.toData(cur);
          pos = t.toPixel({ ...d, [field]: value });
        } else {
          pos = { ...cur, [field]: value };
        }
        if (!Number.isFinite(pos.x) || !Number.isFinite(pos.y)) return;
        commit(q => setPointPosition(q, ref, pos));
      },
      setPartN(key, n) {
        if (!Number.isInteger(n)) return;
        const clamped = Math.min(N_MAX, Math.max(N_MIN, n));
        const part = get().history.present.series.find(q => q.id === key.seriesId)?.parts.find(q => q.id === key.partId);
        if (!part || part.type === 'points') return;
        commit(p => setN(p, key.seriesId, key.partId, clamped));
      },
      stepN(dir) {
        const p0 = get().history.present;
        const keys = selectionParts(pruneSelection(p0, get().selection));
        commit(p => keys.reduce((q, k) => {
          const part = q.series.find(s => s.id === k.seriesId)?.parts.find(x => x.id === k.partId);
          if (!part || part.type === 'points') return q;
          return setN(q, k.seriesId, k.partId, Math.min(N_MAX, Math.max(N_MIN, part.n + dir)));
        }, p));
      },

      undo() {
        // A half-drawn line or curve loses its last point first (the only one: drawing ends); history is left alone.
        const dr = get().drawing;
        if (dr && dr.tool !== 'point') {
          if (dr.tool === 'freehand' || dr.points.length <= 1) { drawingRedo = []; set({ drawing: null }); return; }
          drawingRedo.push(dr.points[dr.points.length - 1]);
          set({ drawing: { tool: dr.tool, points: dr.points.slice(0, -1) } });
          return;
        }
        // Uncommitted draft edits are undone first, so Ctrl+Z never reaches past them to an older edit.
        const d = get().calDraft;
        if (d) {
          const committed = draftFromCalibration(get().history.present.calibration);
          if (!sameDraft(d, committed)) {
            // Points are placed in slot order, so the last uncommitted one is the latest placement.
            const placed = [...CAL_SLOTS].reverse().find(sl => d.points[sl] && !committed.points[sl]);
            set({
              calDraft: placed ? { ...d, points: { ...d.points, [placed]: null } } : committed,
              selectedCal: null,
            });
            return;
          }
        }
        restore(undo(get().history));
      },
      redo() {
        const dr = get().drawing;
        if ((dr?.tool === 'line' || dr?.tool === 'spline') && drawingRedo.length > 0) {
          set({ drawing: { tool: dr.tool, points: [...dr.points, drawingRedo.pop()!] } });
          return;
        }
        restore(redo(get().history));
      },
    };
  });
}

const StoreContext = createContext<StoreApi<AppState> | null>(null);

export function StoreProvider(props: { store: StoreApi<AppState>; children: ReactNode }) {
  return createElement(StoreContext.Provider, { value: props.store }, props.children);
}

export function useAppStore(): StoreApi<AppState> {
  const store = useContext(StoreContext);
  if (!store) throw new Error('StoreProvider is missing');
  return store;
}

export function useApp<T>(selector: (s: AppState) => T): T {
  return useStore(useAppStore(), selector);
}
