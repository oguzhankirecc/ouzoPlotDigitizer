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
    s.drawClick({ x: 0, y: 50 }, 1);
    s.drawClick({ x: 100, y: 50 }, 1);
  });
  return r;
}
const n = (r: Awaited<ReturnType<typeof setup>>) => (r.store.getState().history.present.series[0].parts[1] as LinePart).n;

test('tek parça seçiliyken görünür, iki parçada görünmez', async () => {
  const r = await setup();
  expect(screen.getByTestId('part-card')).toHaveTextContent('Doğru');
  const keys = r.store.getState().history.present.series[0].parts.map(p => ({ seriesId: r.store.getState().history.present.series[0].id, partId: p.id }));
  act(() => r.store.getState().select({ parts: keys, vertices: [] }, 'replace'));
  expect(screen.queryByTestId('part-card')).toBeNull();
});

test('+ ve − düğmeleri', async () => {
  const r = await setup();
  fireEvent.click(screen.getByRole('button', { name: 'N artır' }));
  expect(n(r)).toBe(11);
  fireEvent.click(screen.getByRole('button', { name: 'N azalt' }));
  fireEvent.click(screen.getByRole('button', { name: 'N azalt' }));
  expect(n(r)).toBe(9);
});

test('N kutusu: geçersiz eskiye döner, aralık dışı sınıra çekilir', async () => {
  const r = await setup();
  const box = () => screen.getByLabelText('Nokta sayısı (N)') as HTMLInputElement;
  const type = (v: string) => { fireEvent.change(box(), { target: { value: v } }); fireEvent.blur(box()); };
  for (const bad of ['abc', '', '12.5']) {
    type(bad);
    expect(n(r)).toBe(10);
    expect(box().value).toBe('10');
  }
  type('1');
  expect(n(r)).toBe(2);
  type('100000');
  expect(n(r)).toBe(1000);
  expect(box().value).toBe('1000');
  fireEvent.change(box(), { target: { value: '20' } });
  fireEvent.keyDown(box(), { key: 'Enter' });
  expect(n(r)).toBe(20);
});

test('İngilizce', async () => {
  await setup('en');
  expect(screen.getByTestId('part-card')).toHaveTextContent('Line');
  expect(screen.getByLabelText('Number of points (N)')).toBeInTheDocument();
});
