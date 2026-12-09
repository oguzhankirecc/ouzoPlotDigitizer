import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import type { SplinePart, Vec2 } from '../core/types';
import { fakeDataTransfer } from '../test/dataTransfer';
import { renderApp } from '../test/renderApp';
import { AppShell } from './AppShell';

const png = new File([new Uint8Array([1])], 'p.png', { type: 'image/png' });
async function setup(lang: 'tr' | 'en' = 'tr') {
  const r = renderApp(<AppShell />, lang, { width: 1000, height: 800 });
  fireEvent.paste(document.body, { clipboardData: fakeDataTransfer({ files: [png] }) });
  await waitFor(() => expect(r.store.getState().decoded).not.toBeNull());
  return r;
}
const slider = () => screen.getByLabelText('Yumuşatma') as HTMLInputElement;
const wave = (): Vec2[] => Array.from({ length: 80 }, (_, i) => ({ x: 100 + i * 8, y: 400 + Math.sin(i / 8) * 120 }));
function draw(r: Awaited<ReturnType<typeof setup>>) {
  act(() => {
    const g = r.store.getState();
    g.setTool('freehand');
    const pts = wave();
    g.beginStroke(pts[0]);
    for (const p of pts.slice(1)) g.extendStroke(p, 2);
    g.endStroke(5);
  });
}
const controls = (r: Awaited<ReturnType<typeof setup>>) => (r.store.getState().history.present.series[0].parts[0] as SplinePart).controls.length;

test('yalnız Serbest araçta görünür; varsayılan 75 ve 12 kontrol noktası', async () => {
  const r = await setup();
  expect(screen.queryByTestId('freehand-card')).toBeNull();
  act(() => r.store.getState().setTool('freehand'));
  expect(screen.getByTestId('freehand-card')).toBeInTheDocument();
  expect(slider()).toHaveAttribute('min', '0');
  expect(slider()).toHaveAttribute('max', '100');
  expect(slider().value).toBe('75');
  expect(screen.getByTestId('freehand-card')).toHaveTextContent('12 kontrol noktası');
});

test('uçlar: 100 → 3, 0 → 40 kontrol noktası', async () => {
  const r = await setup();
  act(() => r.store.getState().setTool('freehand'));
  fireEvent.change(slider(), { target: { value: '100' } });
  expect(screen.getByTestId('freehand-card')).toHaveTextContent('3 kontrol noktası');
  fireEvent.change(slider(), { target: { value: '0' } });
  expect(screen.getByTestId('freehand-card')).toHaveTextContent('40 kontrol noktası');
});

test('kaydırıcı son çizimi yeniden uydurur; geçmiş sabit; tek undo çizimi kaldırır', async () => {
  const r = await setup();
  draw(r);
  const before = controls(r);
  const past = r.store.getState().history.past.length;
  fireEvent.change(slider(), { target: { value: '100' } });
  expect(controls(r)).toBeLessThan(before);
  fireEvent.change(slider(), { target: { value: '10' } });
  expect(r.store.getState().history.past).toHaveLength(past);
  act(() => r.store.getState().undo());
  expect(r.store.getState().history.present.series).toHaveLength(0);
});

test('İngilizce', async () => {
  const r = await setup('en');
  act(() => r.store.getState().setTool('freehand'));
  expect(screen.getByLabelText('Smoothing')).toBeInTheDocument();
  expect(screen.getByTestId('freehand-card')).toHaveTextContent('12 control points');
  expect(screen.getByTestId('freehand-card')).toHaveTextContent('Freehand');
});
