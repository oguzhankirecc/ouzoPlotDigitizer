import { createContext, createElement, useContext, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { DecodedImage } from '../canvas/imageInput';
import { fitToView, panBy, zoomAt, zoomTo, type Viewport } from '../canvas/viewport';
import {
  CAL_SLOTS, draftFromCalibration, parseNumber, draftToCalibration, emptyDraft, nextSlot, type CalDraft, type CalSlot,
} from '../core/calibrationDraft';
import { sameCalibration, setCalibration } from '../core/commands';
import { apply, createHistory, redo, undo, type History } from '../core/history';
import { createProject } from '../core/model';
import type { AxisScale, ProjectImage, Vec2 } from '../core/types';

export type Tool = 'select' | 'calibrate';

export interface AppState {
  history: History;
  decoded: DecodedImage | null;
  viewport: Viewport;
  viewSize: { width: number; height: number };
  /** Cursor in image pixels; may lie outside the image. */
  cursor: Vec2 | null;
  /** i18n key of the message to show, if any. */
  error: string | null;
  tool: Tool;
  /** The calibration being edited; non-null exactly while the calibrate tool is active. */
  calDraft: CalDraft | null;
  selectedCal: CalSlot | null;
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
  /** Edits a value's text in the draft only; call commitCal when done. */
  setCalValue(slot: CalSlot, text: string): void;
  setCalScale(axis: 'x' | 'y', scale: AxisScale): void;
  resetCal(): void;
  /** Writes the draft to the project when it is valid and differs from the current calibration. */
  commitCal(): void;
  undo(): void;
  redo(): void;
}

const ZOOM_STEP = 1.25;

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

export function createAppStore(deps: { decode: (dataUrl: string) => Promise<DecodedImage> }): StoreApi<AppState> {
  return createStore<AppState>()((set, get) => {
    const restore = (history: History) => {
      if (history === get().history) return;
      set({
        history,
        calDraft: get().calDraft ? draftFromCalibration(history.present.calibration) : null,
        selectedCal: null,
      });
    };
    const center = (): Vec2 => ({ x: get().viewSize.width / 2, y: get().viewSize.height / 2 });
    return {
      history: createHistory(createProject()),
      decoded: null,
      viewport: { scale: 1, offsetX: 0, offsetY: 0 },
      viewSize: { width: 0, height: 0 },
      cursor: null,
      error: null,
      tool: 'select',
      calDraft: null,
      selectedCal: null,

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
          history: createHistory({ ...createProject(), image }),
          decoded,
          viewport: fitToView(decoded.width, decoded.height, width, height),
          cursor: null,
          error: null,
          tool: 'calibrate',
          calDraft: emptyDraft(),
          selectedCal: null,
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
      setCursor(p) { set({ cursor: get().decoded ? p : null }); },
      setError(key) { set({ error: key }); },
      clearError() { set({ error: null }); },

      setTool(tool) {
        if (tool === get().tool) return;
        set({
          tool,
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
        get().moveCalPoint(slot, { x: q.x + dx, y: q.y + dy });
        get().commitCal();
      },
      selectCal(slot) { set({ selectedCal: slot }); },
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
      undo() {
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
      redo() { restore(redo(get().history)); },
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
