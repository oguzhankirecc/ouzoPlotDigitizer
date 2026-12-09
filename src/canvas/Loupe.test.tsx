import { act, render, screen } from '@testing-library/react';
import { createAppStore, StoreProvider } from '../state/store';
import { Loupe } from './Loupe';
import { screenToImage } from './viewport';

async function renderLoupeWithStore() {
  const store = createAppStore({ decode: async () => ({ width: 4000, height: 3000, source: {} as CanvasImageSource }) });
  render(<StoreProvider store={store}><Loupe /></StoreProvider>);
  await act(() => store.getState().loadImage({ name: 'a.png', dataUrl: 'data:image/png;base64,AA' }));
  return { store };
}

test('imleç görselin içindeyse görünür, dışındaysa gizli', async () => {
  const { store } = await renderLoupeWithStore();
  act(() => store.getState().setCursor({ x: 10, y: 10 }));
  expect(screen.getByTestId('loupe')).toBeInTheDocument();
  act(() => store.getState().setCursor({ x: -5, y: 10 }));
  expect(screen.queryByTestId('loupe')).toBeNull();
  act(() => store.getState().setCursor({ x: 10, y: 3000 }));
  expect(screen.queryByTestId('loupe')).toBeNull();
  act(() => store.getState().setCursor(null));
  expect(screen.queryByTestId('loupe')).toBeNull();
});

test('imleç sol alt köşedeyse büyüteç sağ alta kaçar', async () => {
  const store = createAppStore({ decode: async () => ({ width: 1000, height: 800, source: {} as CanvasImageSource }) });
  store.getState().setViewSize(800, 600);
  render(<StoreProvider store={store}><Loupe /></StoreProvider>);
  await act(() => store.getState().loadImage({ name: 'a.png', dataUrl: 'data:image/png;base64,AA' }));
  const at = (screenPt: { x: number; y: number }) => {
    act(() => store.getState().setCursor(screenToImage(store.getState().viewport, screenPt)));
    return screen.getByTestId('loupe').parentElement?.getAttribute('data-corner');
  };
  expect(at({ x: 400, y: 300 })).toBe('left');
  expect(at({ x: 60, y: 560 })).toBe('right');
  expect(at({ x: 60, y: 300 })).toBe('left');
  expect(at({ x: 400, y: 560 })).toBe('left');
});

test('ok tuşuyla kaydırılan nokta imleç tuval dışındayken de büyüteçte görünür', async () => {
  const { store } = await renderLoupeWithStore();
  act(() => store.getState().setCursor(null));
  act(() => { store.getState().setTool('point'); store.getState().drawClick({ x: 200, y: 200 }, 3); });
  expect(screen.queryByTestId('loupe')).toBeNull();
  act(() => store.getState().nudgeSelection(1, 0));
  expect(screen.getByTestId('loupe')).toBeInTheDocument();
  act(() => store.getState().setCursor(null));
  expect(screen.queryByTestId('loupe')).toBeNull();
});
