import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import type { LinePart, PointsPart, SplinePart, Vec2 } from '../core/types';
import type { Rgb } from '../core/color';
import { createAppStore, StoreProvider, type Tool } from '../state/store';
import { redLineImage } from '../test/pixels';
import type { ColorEngine } from '../worker/colorEngine';
import { CanvasView } from './CanvasView';
import { imageToScreen } from './viewport';
import type { Scene } from './renderer';

const scenes = vi.hoisted(() => [] as Scene[]);
vi.mock('./renderer', async orig => {
  const actual = await orig<typeof import('./renderer')>();
  return { ...actual, drawScene: (ctx: CanvasRenderingContext2D, scene: Scene) => { scenes.push(scene); actual.drawScene(ctx, scene); } };
});
vi.mock('./highlight', () => ({ maskToCanvas: (mask: Uint8Array) => ({ mask }) }));

const near = (y: number) => expect.closeTo(y, 0);

async function setup(tool: Tool, opts: { snap?: boolean; colorEngine?: ColorEngine } = {}) {
  scenes.length = 0;
  const store = createAppStore({
    decode: async () => ({ width: 200, height: 200, source: {} as CanvasImageSource }),
    readPixels: () => redLineImage(),
    colorEngine: opts.colorEngine,
  });
  render(<StoreProvider store={store}><div style={{ width: 800, height: 600 }}><CanvasView /></div></StoreProvider>);
  await act(() => store.getState().loadImage({ name: 'a.png', dataUrl: 'data:image/png;base64,AA' }));
  if (opts.snap ?? true) act(() => store.getState().toggleSnap());
  act(() => store.getState().setTool(tool));
  const canvas = screen.getByTestId('main-canvas');
  const S = (p: Vec2) => imageToScreen(store.getState().viewport, p);
  const ev = (p: Vec2) => ({ button: 0, buttons: 1, clientX: S(p).x, clientY: S(p).y, pointerId: 1 });
  const down = (p: Vec2) => fireEvent.pointerDown(canvas, ev(p));
  const move = (p: Vec2) => fireEvent.pointerMove(canvas, ev(p));
  const up = (p: Vec2) => fireEvent.pointerUp(canvas, ev(p));
  const click = (p: Vec2) => { down(p); up(p); };
  const parts = () => store.getState().history.present.series[0]?.parts ?? [];
  return { store, down, move, up, click, parts };
}

test('snap açık: nokta çizginin ortasına iner', async () => {
  const t = await setup('point');
  t.click({ x: 60, y: 97 });
  const p = (t.parts()[0] as PointsPart).points[0];
  expect(p.x).toBeCloseTo(60, 0);
  expect(Math.abs(p.y - 100.5)).toBeLessThanOrEqual(0.5);
});

test('snap kapalı: nokta tıklanan yerde kalır', async () => {
  const t = await setup('point', { snap: false });
  t.click({ x: 60, y: 97 });
  expect((t.parts()[0] as PointsPart).points[0].y).toBeCloseTo(97, 6);
});

test('doğrunun iki ucu da çizgiye iner', async () => {
  const t = await setup('line');
  t.click({ x: 20, y: 98 });
  t.click({ x: 180, y: 103 });
  const [a, b] = (t.parts()[0] as LinePart).ends;
  expect([a.y, b.y]).toEqual([near(100.5), near(100.5)]);
});

test('eğri kontrolleri çizgiye iner', async () => {
  const t = await setup('spline');
  for (const p of [{ x: 20, y: 98 }, { x: 100, y: 103 }, { x: 180, y: 98 }, { x: 180, y: 99 }]) t.click(p);
  const c = (t.parts()[0] as SplinePart).controls;
  expect(c).toHaveLength(3);
  for (const q of c) expect(Math.abs(q.y - 100.5)).toBeLessThanOrEqual(0.5);
});

test('seç aracında tepe noktası bırakılınca çizgiye iner, tek geçmiş girdisi', async () => {
  const t = await setup('point', { snap: false });
  t.click({ x: 60, y: 50 });
  act(() => t.store.getState().toggleSnap());
  act(() => t.store.getState().setTool('select'));
  act(() => t.store.getState().clearSelection());
  const n = t.store.getState().history.past.length;
  t.down({ x: 60, y: 50 });
  t.move({ x: 70, y: 80 });
  t.up({ x: 80, y: 98 });
  const p = (t.parts()[0] as PointsPart).points[0];
  expect(p.x).toBeCloseTo(80, 0);
  expect(Math.abs(p.y - 100.5)).toBeLessThanOrEqual(0.5);
  expect(t.store.getState().history.past).toHaveLength(n + 1);
});

test('kalibrasyon: yerleştirme ve sürükleyip bırakma çizgiye iner', async () => {
  const t = await setup('calibrate');
  t.click({ x: 30, y: 97 });
  expect(t.store.getState().calDraft!.points.x1!.y).toBeCloseTo(100.5, 0);
  t.down({ x: 30, y: 100.5 });
  t.move({ x: 60, y: 60 });
  t.up({ x: 90, y: 103 });
  const x1 = t.store.getState().calDraft!.points.x1!;
  expect(x1.x).toBeCloseTo(90, 0);
  expect(Math.abs(x1.y - 100.5)).toBeLessThanOrEqual(0.5);
});

test('damlalık tıkı rengi alır ve eşleşme vurgusu çizilir; araç değişince kalkar', async () => {
  const t = await setup('eyedropper', { snap: false });
  t.click({ x: 50, y: 100 });
  expect(t.store.getState().history.present.series[0].detect?.color).toBe('#ff0000');
  await waitFor(() => expect((scenes.at(-1)?.overlay as unknown as { mask?: Uint8Array })?.mask).toBeDefined());
  act(() => t.store.getState().setTool('select'));
  await waitFor(() => expect(scenes.at(-1)?.overlay ?? null).toBeNull());
});

test('yavaş gelen eski maske yeni sonucu ezmez', async () => {
  const pending: Array<{ color: Rgb; resolve: (r: { mask: Uint8Array; count: number }) => void }> = [];
  const engine: ColorEngine = {
    setImage() {},
    mask: color => new Promise(resolve => { pending.push({ color, resolve }); }),
    extract: async () => null,
    dispose() {},
  };
  const t = await setup('eyedropper', { snap: false, colorEngine: engine });
  t.click({ x: 50, y: 100 });   // kırmızı
  await waitFor(() => expect(pending).toHaveLength(1));
  t.click({ x: 50, y: 20 });    // beyaz
  await waitFor(() => expect(pending).toHaveLength(2));
  const fresh = new Uint8Array([2]), stale = new Uint8Array([1]);
  await act(async () => { pending[1].resolve({ mask: fresh, count: 1 }); });
  await act(async () => { pending[0].resolve({ mask: stale, count: 1 }); });
  await waitFor(() => expect((scenes.at(-1)?.overlay as unknown as { mask?: Uint8Array } | undefined)?.mask).toBe(fresh));
  await new Promise(r => setTimeout(r, 50));
  expect((scenes.at(-1)?.overlay as unknown as { mask?: Uint8Array } | undefined)?.mask).toBe(fresh);
});
