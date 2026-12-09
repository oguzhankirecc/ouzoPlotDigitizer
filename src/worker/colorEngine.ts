import type { Rgb, RgbaImage } from '../core/color';
import type { ExtractOptions, ExtractResult } from '../core/extract';
import { createColorHandler, type ColorRequest, type ColorResponse } from './colorProtocol';

export type MaskResult = { mask: Uint8Array; count: number } | null;

/** Whole-image colour work, off the main thread when a worker is available. */
export interface ColorEngine {
  setImage(img: RgbaImage): void;
  /** Pixels within `tolerance` of `color`. Null when there is no image, or when a newer request replaced this one. */
  mask(color: Rgb, tolerance: number): Promise<MaskResult>;
  /** Auto extraction on the image. Null when there is no image, or when a newer request replaced this one. */
  extract(options: ExtractOptions): Promise<ExtractResult | null>;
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
      return r?.type === 'mask' && r.mask ? { mask: r.mask, count: r.count } : null;
    },
    async extract(options) {
      const r = handle({ type: 'extract', id: ++id, options });
      return r?.type === 'extract' ? r.result : null;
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
 * One request of a kind in flight at a time. While it runs, only the newest further request is
 * kept; the ones it replaces resolve to null, so a slow old answer never lands after a newer one.
 */
interface Lane<T> {
  request(make: (id: number) => ColorRequest): Promise<T | null>;
  answer(id: number, value: T | null): void;
  drop(): void;
}

function createLane<T>(post: (req: ColorRequest) => void, nextId: () => number): Lane<T> {
  let inFlight: { id: number; resolve: (r: T | null) => void } | null = null;
  let queued: { make: (id: number) => ColorRequest; resolve: (r: T | null) => void } | null = null;
  const send = (make: (id: number) => ColorRequest, resolve: (r: T | null) => void) => {
    const id = nextId();
    inFlight = { id, resolve };
    post(make(id));
  };
  return {
    request(make) {
      return new Promise(resolve => {
        if (!inFlight) { send(make, resolve); return; }
        queued?.resolve(null);
        queued = { make, resolve };
      });
    },
    answer(id, value) {
      if (!inFlight || inFlight.id !== id) return;
      const done = inFlight.resolve;
      inFlight = null;
      done(value);
      if (queued) {
        const q = queued;
        queued = null;
        send(q.make, q.resolve);
      }
    },
    drop() {
      inFlight?.resolve(null);
      queued?.resolve(null);
      inFlight = null;
      queued = null;
    },
  };
}

export function createWorkerColorEngine(make: () => WorkerLike = defaultWorker): ColorEngine {
  const worker = make();
  let lastId = 0;
  const post = (req: ColorRequest) => worker.postMessage(req);
  const masks = createLane<NonNullable<MaskResult>>(post, () => ++lastId);
  const extracts = createLane<ExtractResult>(post, () => ++lastId);
  worker.onmessage = e => {
    const res = e.data;
    if (res.type === 'mask') masks.answer(res.id, res.mask ? { mask: res.mask, count: res.count } : null);
    else extracts.answer(res.id, res.result);
  };

  return {
    setImage(img) {
      const data = img.data.slice();
      const req: ColorRequest = { type: 'image', image: { width: img.width, height: img.height, data } };
      worker.postMessage(req, [data.buffer]);
    },
    mask(color, tolerance) {
      return masks.request(id => ({ type: 'mask', id, color, tolerance }));
    },
    extract(options) {
      return extracts.request(id => ({ type: 'extract', id, options }));
    },
    dispose() {
      worker.terminate();
      masks.drop();
      extracts.drop();
    },
  };
}
