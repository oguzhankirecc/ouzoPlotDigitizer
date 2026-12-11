import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import type { Vec2 } from '../core/types';
import { createAppStore, StoreProvider } from '../state/store';
import { redLineImage } from '../test/pixels';
import { CanvasView } from './CanvasView';
import { imageToScreen } from './viewport';
import type { Scene } from './renderer';

const scenes = vi.hoisted(() => [] as Scene[]);
vi.mock('./renderer', async orig => {
  const actual = await orig<typeof import('./renderer')>();
  return { ...actual, drawScene: (ctx: CanvasRenderingContext2D, scene: Scene) => { scenes.push(scene); actual.drawScene(ctx, scene); } };
});
vi.mock('./highlight', () => ({ maskToCanvas: (mask: Uint8Array) => ({ mask }) }));

async function setup() {
  scenes.length = 0;
  const store = createAppStore({ decode: async () => ({ width: 200, height: 200, source: {} as CanvasImageSource }), readPixels: () => redLineImage() });
  render(<StoreProvider store={store}><div style={{ width: 800, height: 600 }}><CanvasView /></div></StoreProvider>);
  await act(() => store.getState().loadImage({ name: 'a.png', dataUrl: 'data:,' }));
  act(() => store.getState().setTool('auto'));
  const canvas = screen.getByTestId('main-canvas');
  const S = (p: Vec2) => imageToScreen(store.getState().viewport, p);
  const ev = (p: Vec2) => ({ button: 0, buttons: 1, clientX: S(p).x, clientY: S(p).y, pointerId: 1 });
  const drag = (a: Vec2, b: Vec2) => {
    fireEvent.pointerDown(canvas, ev(a));
    fireEvent.pointerMove(canvas, ev({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }));
    fireEvent.pointerUp(canvas, ev(b));
  };
  const click = (p: Vec2) => { fireEvent.pointerDown(canvas, ev(p)); fireEvent.pointerUp(canvas, ev(p)); };
  const detect = () => store.getState().history.present.series[0]?.detect;
  return { store, drag, click, detect };
}

test('tık rengi seçer; sürükleme alanı ayarlar, rengi değiştirmez', async () => {
  const t = await setup();
  t.click({ x: 50, y: 100 });
  expect(t.detect()?.color).toBe('#ff0000');
  t.drag({ x: 20, y: 20 }, { x: 120, y: 150 });
  expect(t.detect()?.color).toBe('#ff0000');
  const r = t.detect()?.areas?.[0];
  expect(r?.type === 'rect' && r.x).toBeCloseTo(20, 0);
  expect(r?.type === 'rect' && r.width).toBeCloseTo(100, 0);
  await waitFor(() => { const q = scenes.at(-1)?.areas?.[0]; expect(q?.type === 'rect' && q.height).toBeCloseTo(130, 0); });
});

test('vurgu Otomatik araçta da çizilir; alan yalnız Otomatik araçta görünür', async () => {
  const t = await setup();
  t.click({ x: 50, y: 100 });
  t.drag({ x: 20, y: 20 }, { x: 120, y: 150 });
  await waitFor(() => expect((scenes.at(-1)?.overlay as unknown as { mask?: Uint8Array } | undefined)?.mask).toBeDefined());
  act(() => t.store.getState().setTool('select'));
  await waitFor(() => expect(scenes.at(-1)?.areas ?? null).toBeNull());
});

test('fırça: sürükleme fırça alanı ekler (önizleme çizilir); ikinci dikdörtgen öncekine eklenir', async () => {
  const t = await setup();
  t.click({ x: 50, y: 100 });
  t.drag({ x: 20, y: 20 }, { x: 60, y: 60 });
  act(() => t.store.getState().setAreaTool('brush'));
  t.drag({ x: 100, y: 30 }, { x: 180, y: 30 });
  const areas = t.detect()?.areas ?? [];
  expect(areas.map(a => a.type)).toEqual(['rect', 'brush']);
  const b = areas[1];
  const scale = t.store.getState().viewport.scale;
  expect(b.type === 'brush' && b.radius).toBeCloseTo(t.store.getState().brushSize / 2 / scale, 6);
  expect(b.type === 'brush' && b.points.length).toBeGreaterThanOrEqual(2);
  await waitFor(() => expect(scenes.at(-1)?.brushRadius).toBe(t.store.getState().brushSize / 2));
  // Fırça modunda kısa tık yine renk seçer, alan eklemez.
  t.click({ x: 50, y: 100 });
  expect(t.detect()?.areas).toHaveLength(2);
});
