import { act, render, screen } from '@testing-library/react';
import { createAppStore, StoreProvider } from '../state/store';
import { Loupe } from './Loupe';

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
