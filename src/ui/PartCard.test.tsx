import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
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

describe('eklem, bağımsız, sıralama, yön', () => {
  type R = Awaited<ReturnType<typeof setup>>;
  const ser = (r: R) => r.store.getState().history.present.series[0];
  const key = (r: R, i: number) => ({ seriesId: ser(r).id, partId: ser(r).parts[i].id });
  const selectPart = (r: R, i: number) => act(() => r.store.getState().select({ parts: [key(r, i)], vertices: [] }, 'replace'));

  /** setup() çizer: parts[0] (0,0)-(100,0), parts[1] (0,50)-(100,50). Eklem için ikincinin başı birincinin sonuna taşınır. */
  function join(r: R) {
    act(() => {
      const g = r.store.getState();
      g.select({ parts: [], vertices: [{ ...key(r, 1), kind: 'end', index: 0 }] }, 'replace');
      g.beginMove(); g.previewMove({ x: 100, y: -50 }); g.endMove(5);
    });
    expect(ser(r).joints).toHaveLength(1);
  }

  test('eklemsiz uçlar "Eklem yok" yazar', async () => {
    await setup();
    expect(screen.getAllByText('Eklem yok')).toHaveLength(2);
  });

  test('doğru+doğru eklem: Teğet pasif; Ayır eklemi kaldırır', async () => {
    const r = await setup();
    selectPart(r, 0);
    join(r);
    selectPart(r, 0);
    const end = screen.getByRole('group', { name: 'Bitiş eklemi' });
    expect(within(end).getByRole('button', { name: 'Sivri' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(end).getByRole('button', { name: 'Teğet' })).toBeDisabled();
    fireEvent.click(within(end).getByRole('button', { name: 'Ayır' }));
    expect(ser(r).joints).toHaveLength(0);
  });

  test('doğru+eğri eklem Teğet olur; bağımsız parçada kilitli', async () => {
    const r = await setup();
    act(() => {
      const g = r.store.getState();
      g.setTool('spline');
      g.drawClick({ x: 100, y: 200 }, 1); g.drawClick({ x: 150, y: 220 }, 1); g.drawClick({ x: 200, y: 200 }, 1);
      g.finishDrawing();
      g.setTool('select');
      g.select({ parts: [], vertices: [{ ...key(r, 2), kind: 'control', index: 0 }] }, 'replace');
      g.beginMove(); g.previewMove({ x: 0, y: -199 }); g.endMove(5);
    });
    selectPart(r, 0);
    const end = () => screen.getByRole('group', { name: 'Bitiş eklemi' });
    fireEvent.click(within(end()).getByRole('button', { name: 'Teğet' }));
    expect(ser(r).joints[0].kind).toBe('tangent');
    act(() => r.store.getState().setPartDetached(key(r, 0), true));
    expect(within(end()).getByRole('button', { name: 'Sivri' })).toBeDisabled();
    expect(within(end()).getByRole('button', { name: 'Teğet' })).toBeDisabled();
    expect(within(end()).getByText('Kilitli (bağımsız noktalar)')).toBeInTheDocument();
  });

  test('bağımsız onay kutusu: onay reddedilirse kalır, onaylanırsa kapanır; N kutusu pasif', async () => {
    const r = await setup();
    selectPart(r, 0);
    const box = () => screen.getByRole('checkbox', { name: 'Noktaları bağımsız yap' });
    fireEvent.click(box());
    expect((ser(r).parts[0] as LinePart).detached).not.toBeNull();
    expect(screen.getByLabelText('Nokta sayısı (N)')).toBeDisabled();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    fireEvent.click(box());
    expect((ser(r).parts[0] as LinePart).detached).not.toBeNull();
    expect(box()).toBeChecked();
    confirm.mockReturnValue(true);
    fireEvent.click(box());
    expect((ser(r).parts[0] as LinePart).detached).toBeNull();
    confirm.mockRestore();
  });

  test('sıralama seçici ve yönü ters çevir', async () => {
    const r = await setup();
    selectPart(r, 0);
    fireEvent.change(screen.getByLabelText('Sıralama'), { target: { value: 'path' } });
    expect(ser(r).order).toBe('path');
    fireEvent.click(screen.getByRole('button', { name: 'Yönü ters çevir' }));
    expect((ser(r).parts[0] as LinePart).ends[0]).toEqual({ x: 100, y: 0 });
  });

  test('nokta parçasında da yön çevrilir; bağımsız/eklem kontrolleri yok', async () => {
    const r = await setup();
    act(() => {
      const g = r.store.getState();
      g.setTool('point'); g.drawClick({ x: 5, y: 5 }, 1); g.drawClick({ x: 50, y: 50 }, 1); g.setTool('select');
    });
    expect(screen.queryByRole('checkbox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Yönü ters çevir' }));
    expect((ser(r).parts[2] as { points: { x: number }[] }).points[0].x).toBe(50);
  });

  test('İngilizce etiketler', async () => {
    const r = await setup('en');
    selectPart(r, 0);
    expect(screen.getByRole('checkbox', { name: 'Detach points' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reverse direction' })).toBeInTheDocument();
    expect(screen.getByLabelText('Order')).toBeInTheDocument();
  });
});
