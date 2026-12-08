import { createContext, createElement, useContext, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { DecodedImage } from '../canvas/imageInput';
import { fitToView, panBy, zoomAt, zoomTo, type Viewport } from '../canvas/viewport';
import { createHistory, type History } from '../core/history';
import { createProject } from '../core/model';
import type { ProjectImage, Vec2 } from '../core/types';

export interface AppState {
  history: History;
  decoded: DecodedImage | null;
  viewport: Viewport;
  viewSize: { width: number; height: number };
  /** Cursor in image pixels; may lie outside the image. */
  cursor: Vec2 | null;
  /** i18n key of the message to show, if any. */
  error: string | null;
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
}

const ZOOM_STEP = 1.25;

export function createAppStore(deps: { decode: (dataUrl: string) => Promise<DecodedImage> }): StoreApi<AppState> {
  return createStore<AppState>()((set, get) => {
    const center = (): Vec2 => ({ x: get().viewSize.width / 2, y: get().viewSize.height / 2 });
    return {
      history: createHistory(createProject()),
      decoded: null,
      viewport: { scale: 1, offsetX: 0, offsetY: 0 },
      viewSize: { width: 0, height: 0 },
      cursor: null,
      error: null,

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
      setCursor(p) { set({ cursor: p }); },
      setError(key) { set({ error: key }); },
      clearError() { set({ error: null }); },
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
