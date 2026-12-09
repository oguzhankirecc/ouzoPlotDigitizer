import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import type { LinePart } from '../core/types';
import { fakeDataTransfer } from '../test/dataTransfer';
import { renderApp } from '../test/renderApp';
import { AppShell } from './AppShell';

const png = new File([new Uint8Array([1])], 'p.png', { type: 'image/png' });
async function setup(lang: 'tr' | 'en' = 'tr') {
  const r = renderApp(<AppShell />, lang, { width: 1000, height: 800 });
  fireEvent.paste(document.body, { clipboardData: fakeDataTransfer({ files: [png] }) });
  await waitFor(() => expect(r.store.getState().decoded).not.toBeNull());
  act(() => {
    const s = r.store.getState();
    s.setTool('line');
    s.drawClick({ x: 0, y: 0 }, 1);
    s.drawClick({ x: 100, y: 0 }, 1);
    s.setTool('select');
  });
  return r;
}
type R = Awaited<ReturnType<typeof setup>>;
const line = (r: R) => r.store.getState().history.present.series[0].parts[0] as LinePart;
const pickEnd = (r: R, index: 0 | 1) => act(() => {
  const s = r.store.getState().history.present.series[0];
  r.store.getState().select({ parts: [], vertices: [{ seriesId: s.id, partId: s.parts[0].id, kind: 'end', index }] }, 'replace');
});
const box = (name: string) => screen.getByLabelText(name) as HTMLInputElement;

test('tek tepe noktası seçiliyken görünür; parça seçiliyken veya iki noktada görünmez', async () => {
  const r = await setup();
  expect(screen.queryByTestId('vertex-card')).toBeNull();
  pickEnd(r, 1);
  expect(screen.getByTestId('vertex-card')).toBeInTheDocument();
  const s = r.store.getState().history.present.series[0];
  act(() => r.store.getState().select({ parts: [], vertices: [
    { seriesId: s.id, partId: s.parts[0].id, kind: 'end', index: 0 }, { seriesId: s.id, partId: s.parts[0].id, kind: 'end', index: 1 }] }, 'replace'));
  expect(screen.queryByTestId('vertex-card')).toBeNull();
  act(() => r.store.getState().select({ parts: [{ seriesId: s.id, partId: s.parts[0].id }], vertices: [] }, 'replace'));
  expect(screen.queryByTestId('vertex-card')).toBeNull();
});

test('kalibresizde piksel gösterir; Enter uygular', async () => {
  const r = await setup();
  pickEnd(r, 1);
  expect(box('x değeri').value).toBe('100');
  fireEvent.change(box('x değeri'), { target: { value: '7.25' } });
  fireEvent.keyDown(box('x değeri'), { key: 'Enter' });
  expect(line(r).ends[1].x).toBe(7.25);
});

test('geçersiz metin eski değere döner ve proje değişmez', async () => {
  const r = await setup();
  pickEnd(r, 1);
  const h = r.store.getState().history;
  for (const bad of ['abc', '', '1e999']) {
    fireEvent.change(box('y değeri'), { target: { value: bad } });
    fireEvent.blur(box('y değeri'));
    expect(box('y değeri').value).toBe('0');
  }
  expect(r.store.getState().history).toBe(h);
});

test('kutuya yazarken Delete noktayı silmez; İngilizce etiketler', async () => {
  const r = await setup('en');
  pickEnd(r, 1);
  fireEvent.keyDown(box('x value'), { key: 'Delete' });
  expect(r.store.getState().history.present.series[0].parts).toHaveLength(1);
  expect(screen.getByTestId('vertex-card')).toHaveTextContent('Point');
});
