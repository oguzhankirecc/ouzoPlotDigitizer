import type { RgbaImage } from '../core/color';
import type { ColorResponse } from './colorProtocol';
import { createLocalColorEngine, createWorkerColorEngine, type WorkerLike } from './colorEngine';

const img = (): RgbaImage => {
  const data = new Uint8ClampedArray(2 * 2 * 4).fill(255);
  data.set([0, 0, 0, 255], 0);
  return { width: 2, height: 2, data };
};

test('yerel motor maskeyi hesaplar', async () => {
  const e = createLocalColorEngine();
  e.setImage(img());
  expect((await e.mask([0, 0, 0], 5))?.count).toBe(1);
});

function fakeWorker() {
  const sent: unknown[] = [];
  const w: WorkerLike & { sent: unknown[]; reply(r: ColorResponse): void; terminated: boolean } = {
    sent,
    terminated: false,
    onmessage: null,
    onerror: null,
    postMessage(m) { sent.push(m); },
    terminate() { this.terminated = true; },
    reply(r) { this.onmessage?.({ data: r }); },
  };
  return w;
}
const masks = (w: ReturnType<typeof fakeWorker>) => w.sent.filter((m): m is { type: 'mask'; id: number; tolerance: number } => (m as { type: string }).type === 'mask');

test('beklerken gelen isteklerden yalnız sonuncusu gönderilir; aradakiler null', async () => {
  const w = fakeWorker();
  const e = createWorkerColorEngine(() => w);
  const p1 = e.mask([0, 0, 0], 1);
  const p2 = e.mask([0, 0, 0], 2);
  const p3 = e.mask([0, 0, 0], 3);
  const p4 = e.mask([0, 0, 0], 4);
  expect(masks(w)).toHaveLength(1);
  w.reply({ type: 'mask', id: masks(w)[0].id, mask: new Uint8Array([1]), count: 1 });
  expect(await p1).toEqual({ mask: new Uint8Array([1]), count: 1 });
  expect(await p2).toBeNull();
  expect(await p3).toBeNull();
  expect(masks(w)).toHaveLength(2);
  expect(masks(w)[1].tolerance).toBe(4);
  w.reply({ type: 'mask', id: masks(w)[1].id, mask: new Uint8Array([0]), count: 0 });
  expect(await p4).toEqual({ mask: new Uint8Array([0]), count: 0 });
});

test('worker boş maske döndürürse null', async () => {
  const w = fakeWorker();
  const e = createWorkerColorEngine(() => w);
  const p = e.mask([0, 0, 0], 1);
  w.reply({ type: 'mask', id: masks(w)[0].id, mask: null, count: 0 });
  expect(await p).toBeNull();
});

test('setImage kopya aktarır; çağıranın verisi bozulmaz', () => {
  const w = fakeWorker();
  const e = createWorkerColorEngine(() => w);
  const image = img();
  e.setImage(image);
  const msg = w.sent[0] as { type: string; image: RgbaImage };
  expect(msg.type).toBe('image');
  expect(msg.image.data).not.toBe(image.data);
  expect([...msg.image.data]).toEqual([...image.data]);
});

test('dispose: worker sonlanır, bekleyenler null', async () => {
  const w = fakeWorker();
  const e = createWorkerColorEngine(() => w);
  const p1 = e.mask([0, 0, 0], 1);
  const p2 = e.mask([0, 0, 0], 2);
  e.dispose();
  expect(w.terminated).toBe(true);
  expect(await p1).toBeNull();
  expect(await p2).toBeNull();
});

const opts = { color: [0, 0, 0] as [number, number, number], tolerance: 5, area: null, mode: 'markers' as const, n: 20 };

test('yerel motor çıkarma sonucunu döndürür; görsel yoksa null', async () => {
  const e = createLocalColorEngine();
  expect(await e.extract(opts)).toBeNull();
  e.setImage(img());
  expect(await e.extract(opts)).toEqual({ kind: 'points', parts: [] });
});

const extracts = (w: ReturnType<typeof fakeWorker>) => w.sent.filter((m): m is { type: 'extract'; id: number; options: { n: number } } => (m as { type: string }).type === 'extract');

test('çıkarma: tek uçuş, bekleyen en yeni; maske kuyruğunu iptal etmez', async () => {
  const w = fakeWorker();
  const e = createWorkerColorEngine(() => w);
  const m = e.mask([0, 0, 0], 1);
  const x1 = e.extract({ ...opts, n: 1 });
  const x2 = e.extract({ ...opts, n: 2 });
  const x3 = e.extract({ ...opts, n: 3 });
  expect(masks(w)).toHaveLength(1);
  expect(extracts(w)).toHaveLength(1);
  const result = { kind: 'points' as const, parts: [[{ x: 1, y: 2 }]] };
  w.reply({ type: 'extract', id: extracts(w)[0].id, result });
  expect(await x1).toEqual(result);
  expect(await x2).toBeNull();
  expect(extracts(w)[1].options.n).toBe(3);
  w.reply({ type: 'extract', id: extracts(w)[1].id, result: null });
  expect(await x3).toBeNull();
  w.reply({ type: 'mask', id: masks(w)[0].id, mask: new Uint8Array([1]), count: 1 });
  expect((await m)?.count).toBe(1);
});

test('Worker çökerse bekleyen ve sonraki istekler yerel motorla yanıtlanır', async () => {
  const w = fakeWorker();
  const e = createWorkerColorEngine(() => w);
  e.setImage(img());
  const p1 = e.mask([0, 0, 0], 5);
  const p2 = e.mask([0, 0, 0], 5);
  const x = e.extract(opts);
  w.onerror?.(new Event('error'));
  expect(w.terminated).toBe(true);
  expect((await p1)?.count).toBe(1);
  expect((await p2)?.count).toBe(1);
  expect(await x).toEqual({ kind: 'points', parts: [] });
  const before = w.sent.length;
  expect((await e.mask([0, 0, 0], 5))?.count).toBe(1);
  expect(w.sent.length).toBe(before);
});

test('Worker başlatılamazsa yerel motor kullanılır', async () => {
  const e = createWorkerColorEngine(() => { throw new Error('no worker'); });
  e.setImage(img());
  expect((await e.mask([0, 0, 0], 5))?.count).toBe(1);
});
