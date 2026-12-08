import { act, fireEvent, render, screen } from '@testing-library/react';
import { createAppStore, StoreProvider } from '../state/store';
import { CanvasView } from './CanvasView';
import { screenToImage } from './viewport';

async function renderWithStore() {
  const store = createAppStore({ decode: async () => ({ width: 4000, height: 3000, source: {} as CanvasImageSource }) });
  render(<StoreProvider store={store}><div style={{ width: 800, height: 600 }}><CanvasView /></div></StoreProvider>);
  await act(() => store.getState().loadImage({ name: 'a.png', dataUrl: 'data:image/png;base64,AA' }));
  return { store, canvas: screen.getByTestId('main-canvas') as HTMLCanvasElement };
}

test('tuval boyutu mağazaya ve DPR ile iç çözünürlüğe yansır', async () => {
  window.devicePixelRatio = 2;
  try {
    const { store, canvas } = await renderWithStore();
    expect(store.getState().viewSize).toEqual({ width: 800, height: 600 });
    expect([canvas.width, canvas.height]).toEqual([1600, 1200]);
  } finally {
    window.devicePixelRatio = 1;
  }
});

test('görsel yüklenince tuvale sığdırılır', async () => {
  const { store } = await renderWithStore();
  expect(store.getState().viewport.scale).toBeCloseTo(Math.min(752 / 4000, 552 / 3000), 9);
});

test('imleç görsel pikseline çevrilir, ayrılınca null', async () => {
  const { store, canvas } = await renderWithStore();
  const v = store.getState().viewport;
  fireEvent.pointerMove(canvas, { clientX: v.offsetX + 10 * v.scale, clientY: v.offsetY + 20 * v.scale });
  expect(store.getState().cursor!.x).toBeCloseTo(10, 6);
  expect(store.getState().cursor!.y).toBeCloseTo(20, 6);
  fireEvent.pointerLeave(canvas);
  expect(store.getState().cursor).toBeNull();
});

test('tekerlek imleç etrafında yakınlaştırır', async () => {
  const { store, canvas } = await renderWithStore();
  const s0 = store.getState().viewport.scale;
  fireEvent.wheel(canvas, { deltaY: -100, clientX: 300, clientY: 200 });
  expect(store.getState().viewport.scale).toBeCloseTo(s0 * Math.exp(0.15), 9);
});

test('Space + sürükleme kaydırır; Space yokken sol tuş kaydırmaz', async () => {
  const { store, canvas } = await renderWithStore();
  const o = store.getState().viewport;
  fireEvent.pointerDown(canvas, { button: 0, clientX: 100, clientY: 100 });
  fireEvent.pointerMove(canvas, { buttons: 1, clientX: 130, clientY: 90 });
  fireEvent.pointerUp(canvas, { button: 0 });
  expect(store.getState().viewport.offsetX).toBe(o.offsetX);
  fireEvent.keyDown(window, { code: 'Space' });
  fireEvent.pointerDown(canvas, { button: 0, clientX: 100, clientY: 100 });
  fireEvent.pointerMove(canvas, { buttons: 1, clientX: 130, clientY: 90 });
  fireEvent.pointerUp(canvas, { button: 0 });
  fireEvent.keyUp(window, { code: 'Space' });
  expect(store.getState().viewport.offsetX).toBe(o.offsetX + 30);
  expect(store.getState().viewport.offsetY).toBe(o.offsetY - 10);
});

test('orta tuşla sürükleme kaydırır', async () => {
  const { store, canvas } = await renderWithStore();
  const o = store.getState().viewport;
  fireEvent.pointerDown(canvas, { button: 1, clientX: 0, clientY: 0 });
  fireEvent.pointerMove(canvas, { buttons: 4, clientX: 5, clientY: 5 });
  expect(store.getState().viewport.offsetX).toBe(o.offsetX + 5);
});

test('metin kutusundayken Space kaydırma moduna geçirmez', async () => {
  const { store, canvas } = await renderWithStore();
  const input = document.createElement('input'); document.body.appendChild(input);
  const o = store.getState().viewport;
  fireEvent.keyDown(input, { code: 'Space' });
  fireEvent.pointerDown(canvas, { button: 0, clientX: 100, clientY: 100 });
  fireEvent.pointerMove(canvas, { buttons: 1, clientX: 130, clientY: 90 });
  expect(store.getState().viewport.offsetX).toBe(o.offsetX);
  input.remove();
});

test('düğmedeyken Space varsayılanı engellemez ve kaydırma moduna geçirmez', async () => {
  const { store, canvas } = await renderWithStore();
  const button = document.createElement('button');
  document.body.appendChild(button);
  expect(fireEvent.keyDown(button, { code: 'Space' })).toBe(true);
  const before = store.getState().viewport;
  fireEvent.pointerDown(canvas, { button: 0, clientX: 100, clientY: 100, pointerId: 1 });
  fireEvent.pointerMove(canvas, { clientX: 150, clientY: 120, pointerId: 1 });
  expect(store.getState().viewport).toEqual(before);
  button.remove();
});

async function renderCalibrating() {
  const r = await renderWithStore();
  expect(r.store.getState().tool).toBe('calibrate');
  return r;
}
const click = (canvas: HTMLElement, x: number, y: number) => {
  fireEvent.pointerDown(canvas, { button: 0, clientX: x, clientY: y, pointerId: 1 });
  fireEvent.pointerUp(canvas, { button: 0, clientX: x, clientY: y, pointerId: 1 });
};

test('kalibrasyon aracında boş yere tıklama sıradaki noktayı koyar', async () => {
  const { store, canvas } = await renderCalibrating();
  click(canvas, 100, 200);
  const v = store.getState().viewport;
  expect(store.getState().calDraft?.points.x1).toEqual(screenToImage(v, { x: 100, y: 200 }));
  click(canvas, 300, 200);
  expect(store.getState().calDraft?.points.x2).toEqual(screenToImage(v, { x: 300, y: 200 }));
});

test('noktaya basıp sürükleyince nokta kayar, bırakınca bir kez işlenir', async () => {
  const { store, canvas } = await renderCalibrating();
  for (const [x, y] of [[100, 500], [700, 500], [100, 500], [100, 100]]) click(canvas, x, y);
  const s = store.getState();
  for (const [k, t] of [['x1', '0'], ['x2', '10'], ['y1', '0'], ['y2', '60']] as const) s.setCalValue(k, t);
  act(() => s.commitCal());
  const n = store.getState().history.past.length;
  const v = store.getState().viewport;
  const start = store.getState().calDraft!.points.x2!;
  fireEvent.pointerDown(canvas, { button: 0, clientX: 703, clientY: 500, pointerId: 1 });   // 3 px yandan tut
  fireEvent.pointerMove(canvas, { buttons: 1, clientX: 733, clientY: 510, pointerId: 1 });
  expect(store.getState().history.past.length).toBe(n);
  fireEvent.pointerUp(canvas, { button: 0, clientX: 733, clientY: 510, pointerId: 1 });
  const p = store.getState().calDraft!.points.x2!;
  // Sürükleme başlayınca nokta imlecin tam altına gelir (büyüteç artısıyla hizalama için).
  expect(p).toEqual(screenToImage(v, { x: 733, y: 510 }));
  expect(start).not.toEqual(p);
  expect(store.getState().history.past.length).toBe(n + 1);
  expect(store.getState().history.present.calibration?.x.p2).toEqual(p);
});

test('Space basılıyken sol tuş nokta koymaz', async () => {
  const { store, canvas } = await renderCalibrating();
  fireEvent.keyDown(window, { code: 'Space' });
  click(canvas, 100, 200);
  fireEvent.keyUp(window, { code: 'Space' });
  expect(store.getState().calDraft?.points.x1).toBeNull();
});

test('seç aracında tıklama nokta koymaz', async () => {
  const { store, canvas } = await renderCalibrating();
  act(() => store.getState().setTool('select'));
  click(canvas, 100, 200);
  act(() => store.getState().setTool('calibrate'));
  expect(store.getState().calDraft?.points.x1).toBeNull();
});

test('ortak orijin: X1 üzerine tıklamak sıradaki Y1 noktasını oraya koyar', async () => {
  const { store, canvas } = await renderCalibrating();
  click(canvas, 100, 500);
  click(canvas, 700, 500);
  click(canvas, 101, 500);
  const v = store.getState().viewport;
  expect(store.getState().calDraft?.points.y1).toEqual(screenToImage(v, { x: 101, y: 500 }));
  expect(store.getState().calDraft?.points.x1).toEqual(screenToImage(v, { x: 100, y: 500 }));
  expect(store.getState().selectedCal).toBe('y1');
});

test('dört nokta varken bir işaretçiye tıklamak onu seçer, taşımaz', async () => {
  const { store, canvas } = await renderCalibrating();
  for (const [x, y] of [[100, 500], [700, 500], [100, 400], [100, 100]]) click(canvas, x, y);
  const before = store.getState().calDraft!.points.x2;
  click(canvas, 702, 501);
  expect(store.getState().selectedCal).toBe('x2');
  expect(store.getState().calDraft!.points.x2).toEqual(before);
});
