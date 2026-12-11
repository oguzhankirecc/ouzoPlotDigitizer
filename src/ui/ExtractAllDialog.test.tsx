import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { fill } from '../test/pixels';
import type { RgbaImage } from '../core/color';
import { renderApp } from '../test/renderApp';
import { fakeDataTransfer } from '../test/dataTransfer';
import { AppShell } from './AppShell';

const png = new File([new Uint8Array([1])], 'p.png', { type: 'image/png' });
/** White 200×200: a red line (rows 49–51), a blue line (rows 149–151) and a black axis (rows 9–10). */
function chart(): RgbaImage {
  const img = { width: 200, height: 200, data: new Uint8ClampedArray(200 * 200 * 4).fill(255) };
  fill(img, 0, 49, 199, 51, [255, 0, 0]);
  fill(img, 0, 149, 199, 151, [0, 0, 255]);
  fill(img, 0, 9, 199, 10, [0, 0, 0]);
  return img;
}
async function setup() {
  const r = renderApp(<AppShell />, 'tr', { width: 200, height: 200 }, { readPixels: () => chart() });
  fireEvent.paste(document.body, { clipboardData: fakeDataTransfer({ files: [png] }) });
  await waitFor(() => expect(r.store.getState().palette.length).toBeGreaterThan(0));
  act(() => r.store.getState().setTool('auto'));
  return r;
}

test('eksen rengi varsayılan kapalı; renkler seriler olur ve tek adımda geri alınır', async () => {
  const r = await setup();
  fireEvent.click(screen.getByRole('button', { name: 'Tüm renkleri çıkar…' }));
  const dlg = screen.getByRole('dialog');
  const boxes = within(dlg).getAllByRole('checkbox') as HTMLInputElement[];
  expect(boxes.length).toBe(3);
  expect(boxes.filter(b => !b.checked).map(b => b.getAttribute('aria-label'))).toEqual(['#000000']);
  fireEvent.click(within(dlg).getByRole('button', { name: '2 rengi çıkar' }));
  await within(dlg).findByTestId('xall-result');
  const p = r.store.getState().history.present;
  expect(p.series).toHaveLength(2);
  expect(p.series.map(s => s.detect?.color).sort()).toEqual(['#0000ff', '#ff0000']);
  expect(p.series.every(s => s.parts.length === 1 && s.detect?.parts?.[0] === s.parts[0].id)).toBe(true);
  fireEvent.click(within(dlg).getByRole('button', { name: 'Kapat' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  act(() => r.store.getState().undo());
  expect(r.store.getState().history.present.series).toHaveLength(0);
});

test('sonuç vermeyen renk seri açmaz ve özette görünür', async () => {
  const r = await setup();
  // A search area that only covers the red line leaves the blue colour empty.
  act(() => {
    const s = r.store.getState();
    s.pickColor({ x: 50, y: 50 });
    s.addRectArea({ x: 0, y: 40 }, { x: 200, y: 60 });
  });
  fireEvent.click(screen.getByRole('button', { name: 'Tüm renkleri çıkar…' }));
  fireEvent.click(screen.getByRole('button', { name: '2 rengi çıkar' }));
  const res = await screen.findByTestId('xall-result');
  expect(res).toHaveTextContent('Bu renkte sonuç yok');
  expect(r.store.getState().history.present.series.filter(s => s.parts.length > 0)).toHaveLength(1);
});
