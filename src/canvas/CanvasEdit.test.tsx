import { act, fireEvent, render, screen } from '@testing-library/react';
import type { PointsPart, SplinePart, Vec2 } from '../core/types';
import { createAppStore, StoreProvider, type Tool } from '../state/store';
import { CanvasView } from './CanvasView';
import { imageToScreen } from './viewport';

async function setup(tool: Tool) {
  const store = createAppStore({ decode: async () => ({ width: 1000, height: 800, source: {} as CanvasImageSource }) });
  render(<StoreProvider store={store}><div style={{ width: 800, height: 600 }}><CanvasView /></div></StoreProvider>);
  await act(() => store.getState().loadImage({ name: 'a.png', dataUrl: 'data:image/png;base64,AA' }));
  act(() => store.getState().setTool(tool));
  const canvas = screen.getByTestId('main-canvas');
  const S = (p: Vec2) => imageToScreen(store.getState().viewport, p);
  const down = (p: Vec2, o: object = {}) => fireEvent.pointerDown(canvas, { button: 0, clientX: S(p).x, clientY: S(p).y, pointerId: 1, ...o });
  const move = (p: Vec2) => fireEvent.pointerMove(canvas, { buttons: 1, clientX: S(p).x, clientY: S(p).y, pointerId: 1 });
  const up = (p: Vec2) => fireEvent.pointerUp(canvas, { button: 0, clientX: S(p).x, clientY: S(p).y, pointerId: 1 });
  const click = (p: Vec2) => { down(p); up(p); };
  const parts = () => store.getState().history.present.series[0]?.parts ?? [];
  return { store, canvas, down, move, up, click, parts };
}

const near = (p: Vec2) => expect.objectContaining({ x: expect.closeTo(p.x, 6), y: expect.closeTo(p.y, 6) });

describe('çizim araçlarında var olan noktayı düzenleme', () => {
  test('nokta aracı: var olan noktaya tıklama yeni nokta koymaz, onu seçer', async () => {
    const t = await setup('point');
    t.click({ x: 100, y: 100 });
    t.click({ x: 500, y: 300 });
    const n = t.store.getState().history.past.length;
    t.click({ x: 101, y: 101 });
    expect((t.parts()[0] as PointsPart).points).toHaveLength(2);
    expect(t.store.getState().history.past).toHaveLength(n);
    expect(t.store.getState().selection.vertices).toEqual([expect.objectContaining({ kind: 'point', index: 0 })]);
  });

  test('nokta aracı: var olan noktayı sürüklemek onu taşır (tek adım); sonra tık aynı parçaya ekler', async () => {
    const t = await setup('point');
    t.click({ x: 100, y: 100 });
    t.click({ x: 500, y: 300 });
    const n = t.store.getState().history.past.length;
    t.down({ x: 100, y: 100 });
    t.move({ x: 150, y: 140 });
    t.up({ x: 200, y: 180 });
    expect((t.parts()[0] as PointsPart).points).toEqual([near({ x: 200, y: 180 }), near({ x: 500, y: 300 })]);
    expect(t.store.getState().history.past).toHaveLength(n + 1);
    t.click({ x: 800, y: 600 });
    expect(t.parts()).toHaveLength(1);
    expect((t.parts()[0] as PointsPart).points).toHaveLength(3);
  });

  test('eğri aracı: boştayken kontrol noktasına basmak onu düzenler; çizim sürerken tık çizime gider', async () => {
    const t = await setup('spline');
    for (const p of [{ x: 100, y: 700 }, { x: 500, y: 300 }, { x: 900, y: 600 }]) t.click(p);
    t.click({ x: 901, y: 601 });
    expect((t.parts()[0] as SplinePart).controls).toHaveLength(3);
    t.down({ x: 500, y: 300 });
    t.move({ x: 520, y: 250 });
    t.up({ x: 520, y: 200 });
    expect((t.parts()[0] as SplinePart).controls[1]).toEqual(near({ x: 520, y: 200 }));
    expect(t.store.getState().drawing).toBeNull();
    // Yeni çizim başlayınca var olan noktaya tık da çizime eklenir.
    t.click({ x: 100, y: 100 });
    t.click({ x: 520, y: 200 });
    expect(t.store.getState().drawing).toEqual({ tool: 'spline', points: [near({ x: 100, y: 100 }), near({ x: 520, y: 200 })] });
  });
});

describe('Seç aracında kalibrasyon işaretleri', () => {
  async function calibrated() {
    const t = await setup('calibrate');
    const st = t.store.getState();
    for (const [slot, p, v] of [['x1', { x: 100, y: 700 }, '0'], ['x2', { x: 900, y: 700 }, '10'], ['y1', { x: 100, y: 700 }, '0'], ['y2', { x: 100, y: 100 }, '5']] as const) {
      act(() => { st.placeCalPoint(p); st.setCalValue(slot, v); st.commitCal(); });
    }
    act(() => t.store.getState().setTool('select'));
    return t;
  }

  test('işarete tıklama Kalibre aracına geçirir ve noktayı seçer', async () => {
    const t = await calibrated();
    expect(t.store.getState().history.present.calibration).not.toBeNull();
    t.click({ x: 900, y: 700 });
    expect(t.store.getState().tool).toBe('calibrate');
    expect(t.store.getState().selectedCal).toBe('x2');
  });

  test('işareti sürüklemek kalibrasyonu tek adımda değiştirir', async () => {
    const t = await calibrated();
    const n = t.store.getState().history.past.length;
    t.down({ x: 100, y: 100 });
    t.move({ x: 105, y: 120 });
    t.up({ x: 110, y: 150 });
    expect(t.store.getState().history.present.calibration?.y.p2).toEqual(near({ x: 110, y: 150 }));
    expect(t.store.getState().history.past).toHaveLength(n + 1);
  });

  test('işaretle çakışan veri noktası önceliklidir', async () => {
    const t = await calibrated();
    act(() => t.store.getState().setTool('point'));
    t.click({ x: 900, y: 700 });
    act(() => t.store.getState().setTool('select'));
    t.click({ x: 900, y: 700 });
    expect(t.store.getState().tool).toBe('select');
    expect(t.store.getState().selection.vertices).toHaveLength(1);
  });
});

describe('eğriye araya kontrol noktası ekleme', () => {
  async function curve(tool: Tool) {
    const t = await setup('spline');
    for (const p of [{ x: 100, y: 500 }, { x: 500, y: 500 }, { x: 900, y: 500 }]) t.click(p);
    act(() => t.store.getState().finishDrawing());
    act(() => t.store.getState().setTool(tool));
    return t;
  }
  const controls = (t: Awaited<ReturnType<typeof setup>>) => (t.parts()[0] as SplinePart).controls;

  test('Eğri aracında Alt+tık gövdeye kontrol ekler', async () => {
    const t = await curve('spline');
    t.down({ x: 300, y: 500 }, { altKey: true });
    t.up({ x: 300, y: 500 });
    expect(controls(t)).toHaveLength(4);
    expect(controls(t)[1]).toEqual(near({ x: 300, y: 500 }));
    expect(t.store.getState().drawing).toBeNull();
  });

  test('Seç aracında Alt+tık da ekler', async () => {
    const t = await curve('select');
    t.down({ x: 700, y: 500 }, { altKey: true });
    t.up({ x: 700, y: 500 });
    expect(controls(t)).toHaveLength(4);
  });

  test('Eğri aracında çizim yokken gövdeye çift tık kontrol ekler', async () => {
    const t = await curve('spline');
    t.click({ x: 300, y: 500 });
    t.click({ x: 300, y: 500 });
    expect(t.store.getState().drawing).toBeNull();
    const S = imageToScreen(t.store.getState().viewport, { x: 300, y: 500 });
    fireEvent.doubleClick(t.canvas, { clientX: S.x, clientY: S.y });
    expect(controls(t)).toHaveLength(4);
    expect(t.parts()).toHaveLength(1);
  });
});
