import type { Rgb, RgbaImage } from '../core/color';
import { createColorHandler, type ColorRequest, type ColorResponse } from './colorProtocol';

export type MaskResult = { mask: Uint8Array; count: number } | null;

/** Whole-image colour work, off the main thread when a worker is available. */
export interface ColorEngine {
  setImage(img: RgbaImage): void;
  /** Pixels within `tolerance` of `color`. Null when there is no image, or when a newer request replaced this one. */
  mask(color: Rgb, tolerance: number): Promise<MaskResult>;
  dispose(): void;
}

/** Runs on the calling thread (tests, and browsers that cannot start the worker). */
export function createLocalColorEngine(): ColorEngine {
  const handle = createColorHandler();
  let id = 0;
  return {
    setImage(img) { handle({ type: 'image', image: img }); },
    async mask(color, tolerance) {
      const r = handle({ type: 'mask', id: ++id, color, tolerance });
      return r?.mask ? { mask: r.mask, count: r.count } : null;
    },
    dispose() {},
  };
}

export interface WorkerLike {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  onmessage: ((e: { data: ColorResponse }) => void) | null;
  terminate(): void;
}

const defaultWorker = (): WorkerLike =>
  new Worker(new URL('./color.worker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerLike;

/**
 * One mask request in flight at a time. While it runs, only the newest further request is kept;
 * the ones it replaces resolve to null, so a slow old answer never lands after a newer one.
 */
export function createWorkerColorEngine(make: () => WorkerLike = defaultWorker): ColorEngine {
  const worker = make();
  let nextId = 0;
  let inFlight: { id: number; resolve: (r: MaskResult) => void } | null = null;
  let queued: { color: Rgb; tolerance: number; resolve: (r: MaskResult) => void } | null = null;

  const send = (color: Rgb, tolerance: number, resolve: (r: MaskResult) => void) => {
    const id = ++nextId;
    inFlight = { id, resolve };
    const req: ColorRequest = { type: 'mask', id, color, tolerance };
    worker.postMessage(req);
  };
  worker.onmessage = e => {
    const res = e.data;
    if (!inFlight || res.id !== inFlight.id) return;
    const done = inFlight.resolve;
    inFlight = null;
    done(res.mask ? { mask: res.mask, count: res.count } : null);
    if (queued) {
      const q = queued;
      queued = null;
      send(q.color, q.tolerance, q.resolve);
    }
  };

  return {
    setImage(img) {
      const data = img.data.slice();
      const req: ColorRequest = { type: 'image', image: { width: img.width, height: img.height, data } };
      worker.postMessage(req, [data.buffer]);
    },
    mask(color, tolerance) {
      return new Promise(resolve => {
        if (!inFlight) { send(color, tolerance, resolve); return; }
        queued?.resolve(null);
        queued = { color, tolerance, resolve };
      });
    },
    dispose() {
      worker.terminate();
      inFlight?.resolve(null);
      queued?.resolve(null);
      inFlight = null;
      queued = null;
    },
  };
}
