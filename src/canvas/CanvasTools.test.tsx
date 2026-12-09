import { act, fireEvent, render, screen } from '@testing-library/react';
import type { LinePart, SplinePart, Vec2 } from '../core/types';
import { createAppStore, StoreProvider, type Tool } from '../state/store';
import { splineToPolyline } from '../core/spline';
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
  const move = (p: Vec2, o: object = {}) => fireEvent.pointerMove(canvas, { buttons: 1, clientX: S(p).x, clientY: S(p).y, pointerId: 1, ...o });
  const up = (p: Vec2, o: object = {}) => fireEvent.pointerUp(canvas, { button: 0, clientX: S(p).x, clientY: S(p).y, pointerId: 1, ...o });
  const click = (p: Vec2, o: object = {}) => { down(p, o); up(p, o); };
  const parts = () => store.getState().history.present.series[0]?.parts ?? [];
  return { store, canvas, S, down, move, up, click, parts };
}

test('doğru aracıyla iki tık doğru çizer', async () => {
  const t = await setup('line');
  t.click({ x: 100, y: 700 });
  t.click({ x: 900, y: 100 });
  expect((t.parts()[0] as LinePart).ends).toEqual([{ x: 100, y: 700 }, { x: 900, y: 100 }].map(p => expect.objectContaining({ x: expect.closeTo(p.x, 6), y: expect.closeTo(p.y, 6) })));
});

test('bas-sürükle-bırak da doğru çizer', async () => {
  const t = await setup('line');
  t.down({ x: 100, y: 700 });
  t.move({ x: 500, y: 400 });
  t.up({ x: 900, y: 100 });
  expect(t.parts()).toHaveLength(1);
  expect((t.parts()[0] as LinePart).ends[1].x).toBeCloseTo(900, 6);
});

test('eğri aracıyla üç tık + son noktaya tık eğriyi bitirir', async () => {
  const t = await setup('spline');
  for (const p of [{ x: 100, y: 700 }, { x: 500, y: 300 }, { x: 900, y: 600 }]) t.click(p);
  expect(t.parts()).toHaveLength(0);
  t.click({ x: 901, y: 601 });
  expect((t.parts()[0] as SplinePart).controls).toHaveLength(3);
});

async function withLine() {
  const t = await setup('line');
  t.click({ x: 100, y: 500 });
  t.click({ x: 900, y: 500 });
  act(() => t.store.getState().setTool('select'));
  act(() => t.store.getState().clearSelection());
  return t;
}

test('seç aracında uç noktayı sürükleyince nokta imlecin altına gelir, tek girdi', async () => {
  const t = await withLine();
  const n = t.store.getState().history.past.length;
  t.down({ x: 903, y: 502 });                      // ucun hemen yanından tut
  t.move({ x: 850, y: 450 });
  t.up({ x: 800, y: 400 });
  const L = t.parts()[0] as LinePart;
  expect(L.ends[1].x).toBeCloseTo(800, 6);
  expect(L.ends[1].y).toBeCloseTo(400, 6);
  expect(L.ends[0].x).toBeCloseTo(100, 6);
  expect(L.ends[0].y).toBeCloseTo(500, 6);
  expect(t.store.getState().history.past).toHaveLength(n + 1);
});

test('gövdeyi sürükleyince parça tutulduğu yerden kayar', async () => {
  const t = await withLine();
  t.down({ x: 500, y: 501 });
  t.move({ x: 520, y: 511 });
  t.up({ x: 540, y: 521 });
  const L = t.parts()[0] as LinePart;
  expect(L.ends[0].x).toBeCloseTo(140, 6);
  expect(L.ends[0].y).toBeCloseTo(520, 6);
  expect(L.ends[1].x).toBeCloseTo(940, 6);
});

test('Shift+tık seçime ekler/çıkarır; boşluğa tık temizler', async () => {
  const t = await withLine();
  t.click({ x: 100, y: 500 });
  t.click({ x: 900, y: 500 }, { shiftKey: true });
  expect(t.store.getState().selection.vertices).toHaveLength(2);
  t.click({ x: 900, y: 500 }, { shiftKey: true });
  expect(t.store.getState().selection.vertices).toHaveLength(1);
  t.click({ x: 500, y: 100 });
  expect(t.store.getState().selection).toEqual({ parts: [], vertices: [] });
});

test('kutu seçimi içteki tepe noktalarını seçer', async () => {
  const t = await withLine();
  t.down({ x: 50, y: 450 });
  t.move({ x: 300, y: 550 });
  t.up({ x: 300, y: 550 });
  expect(t.store.getState().selection.vertices).toEqual([expect.objectContaining({ kind: 'end', index: 0 })]);
});

test('pointercancel sürüklemeyi geri alır', async () => {
  const t = await withLine();
  const before = t.store.getState().history;
  t.down({ x: 900, y: 500 });
  t.move({ x: 800, y: 400 });
  fireEvent.pointerCancel(t.canvas, { pointerId: 1 });
  expect(t.store.getState().history).toBe(before);
});

test('Space basılıyken sol tuş çizmez', async () => {
  const t = await setup('point');
  fireEvent.keyDown(window, { code: 'Space' });
  t.click({ x: 100, y: 100 });
  fireEvent.keyUp(window, { code: 'Space' });
  expect(t.parts()).toHaveLength(0);
});

test('nokta aracı tıklanan yere nokta koyar', async () => {
  const t = await setup('point');
  t.click({ x: 100, y: 100 });
  t.click({ x: 200, y: 100 });
  expect(t.parts()).toHaveLength(1);
  expect(t.parts()[0]).toMatchObject({ type: 'points' });
});

test('seçili parçanın tutamacını sürüklemek yalnız o noktayı taşır', async () => {
  const t = await setup('line');
  t.click({ x: 100, y: 500 });
  t.click({ x: 900, y: 500 });
  act(() => t.store.getState().setTool('select'));
  expect(t.store.getState().selection.parts).toHaveLength(1);       // çizilen doğru seçili
  t.down({ x: 900, y: 500 });
  t.move({ x: 900, y: 450 });
  t.up({ x: 900, y: 400 });
  const L = t.parts()[0] as LinePart;
  expect(L.ends[0].y).toBeCloseTo(500, 6);
  expect(L.ends[1].y).toBeCloseTo(400, 6);
});

test('seçili birden çok tepe noktasından birini sürüklemek hepsini taşır', async () => {
  const t = await withLine();
  t.click({ x: 100, y: 500 });
  t.click({ x: 900, y: 500 }, { shiftKey: true });
  t.down({ x: 900, y: 500 });
  t.move({ x: 900, y: 450 });
  t.up({ x: 900, y: 400 });
  const L = t.parts()[0] as LinePart;
  expect(L.ends[0].y).toBeCloseTo(400, 6);
  expect(L.ends[1].y).toBeCloseTo(400, 6);
});

describe('eklem ve kontrol ekleme', () => {
  async function twoLines() {
    const t = await setup('line');
    t.click({ x: 100, y: 300 }); t.click({ x: 400, y: 300 });
    t.click({ x: 600, y: 300 }); t.click({ x: 900, y: 500 });
    act(() => { t.store.getState().setTool('select'); t.store.getState().clearSelection(); });
    return t;
  }
  const drag = (t: Awaited<ReturnType<typeof setup>>, from: Vec2, to: Vec2) => {
    t.down(from); t.move({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }); t.up(to);
  };

  test('bir ucu başka bir ucun yanına bırakmak eklem kurar; tek geri alma döndürür', async () => {
    const t = await twoLines();
    const n = t.store.getState().history.past.length;
    drag(t, { x: 600, y: 300 }, { x: 405, y: 302 });
    const s = t.store.getState().history.present.series[0];
    expect(s.joints).toHaveLength(1);
    expect((s.parts[1] as LinePart).ends[0].x).toBeCloseTo((s.parts[0] as LinePart).ends[1].x, 9);
    expect((s.parts[1] as LinePart).ends[0].y).toBeCloseTo((s.parts[0] as LinePart).ends[1].y, 9);
    expect(t.store.getState().history.past).toHaveLength(n + 1);
    act(() => t.store.getState().undo());
    expect(t.store.getState().history.present.series[0].joints).toHaveLength(0);
  });

  test('uzağa bırakmak eklem kurmaz', async () => {
    const t = await twoLines();
    drag(t, { x: 600, y: 300 }, { x: 600, y: 600 });
    expect(t.store.getState().history.present.series[0].joints).toHaveLength(0);
  });

  async function withSpline() {
    const t = await setup('spline');
    for (const p of [{ x: 100, y: 500 }, { x: 500, y: 300 }, { x: 900, y: 500 }]) t.click(p);
    act(() => { t.store.getState().finishDrawing(); t.store.getState().setTool('select'); t.store.getState().clearSelection(); });
    const s = t.store.getState().history.present.series[0];
    const poly = splineToPolyline((s.parts[0] as SplinePart).controls);
    const onCurve = poly[48];                         // 2. aralığın ortası
    return { t, onCurve };
  }

  test('eğri gövdesine çift tık kontrol ekler ve seçer', async () => {
    const { t, onCurve } = await withSpline();
    const sp = t.S(onCurve);
    fireEvent.doubleClick(t.canvas, { clientX: sp.x, clientY: sp.y });
    expect((t.parts()[0] as SplinePart).controls).toHaveLength(4);
    expect(t.store.getState().selection.vertices).toHaveLength(1);
  });

  test('tutamaç ve boşluk üstüne çift tık hiçbir şey eklemez', async () => {
    const { t } = await withSpline();
    const h = t.store.getState().history;
    const ctl = t.S({ x: 500, y: 300 });
    fireEvent.doubleClick(t.canvas, { clientX: ctl.x, clientY: ctl.y });
    const far = t.S({ x: 500, y: 700 });
    fireEvent.doubleClick(t.canvas, { clientX: far.x, clientY: far.y });
    expect(t.store.getState().history).toBe(h);
  });

  test('doğru gövdesine çift tık hiçbir şey eklemez', async () => {
    const t = await twoLines();
    const h = t.store.getState().history;
    const q = t.S({ x: 250, y: 300 });
    fireEvent.doubleClick(t.canvas, { clientX: q.x, clientY: q.y });
    expect(t.store.getState().history).toBe(h);
  });
});

describe('serbest çizim', () => {
  const wave = (t: Awaited<ReturnType<typeof setup>>, dy = 0) => {
    t.down({ x: 100, y: 400 + dy });
    for (let i = 1; i <= 20; i++) t.move({ x: 100 + i * 30, y: 400 + dy + Math.sin(i / 3) * 100 });
    t.up({ x: 700, y: 400 + dy });
  };

  test('basılı sürükleyip bırakmak eğri parçası oluşturur', async () => {
    const t = await setup('freehand');
    wave(t);
    expect(t.parts()).toHaveLength(1);
    expect(t.parts()[0]).toMatchObject({ type: 'spline', n: 20 });
    expect(t.store.getState().drawing).toBeNull();
  });

  test('çizim sürerken iz önizlenir', async () => {
    const t = await setup('freehand');
    t.down({ x: 100, y: 400 });
    t.move({ x: 200, y: 450 });
    t.move({ x: 300, y: 400 });
    const d = t.store.getState().drawing;
    expect(d?.tool).toBe('freehand');
    expect((d as { points: unknown[] }).points.length).toBeGreaterThan(1);
    t.up({ x: 300, y: 400 });
  });

  test('yalnız tık parça oluşturmaz', async () => {
    const t = await setup('freehand');
    t.click({ x: 100, y: 400 });
    expect(t.parts()).toHaveLength(0);
    expect(t.store.getState().drawing).toBeNull();
  });

  test('pointercancel çizimi iptal eder', async () => {
    const t = await setup('freehand');
    t.down({ x: 100, y: 400 });
    t.move({ x: 300, y: 500 });
    fireEvent.pointerCancel(t.canvas, { pointerId: 1 });
    expect(t.parts()).toHaveLength(0);
    expect(t.store.getState().drawing).toBeNull();
  });

  test('ikinci çizim ikinci parçayı ekler ve onu seçer', async () => {
    const t = await setup('freehand');
    wave(t);
    wave(t, 200);
    expect(t.parts()).toHaveLength(2);
    expect(t.store.getState().selection.parts[0].partId).toBe(t.parts()[1].id);
  });

  test('Space basılıyken sol tuş çizmez', async () => {
    const t = await setup('freehand');
    fireEvent.keyDown(window, { code: 'Space' });
    wave(t);
    fireEvent.keyUp(window, { code: 'Space' });
    expect(t.parts()).toHaveLength(0);
  });
});
