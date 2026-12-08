import { act, fireEvent, render, screen } from '@testing-library/react';
import { createAppStore, StoreProvider } from '../state/store';
import { CanvasView } from './CanvasView';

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
