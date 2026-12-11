import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { fakeDataTransfer } from '../test/dataTransfer';
import { renderApp } from '../test/renderApp';
import { AppShell } from './AppShell';

const png = new File([new Uint8Array([1])], 'p.png', { type: 'image/png' });
async function setup() {
  const r = renderApp(<AppShell />, 'tr', { width: 1000, height: 800 });
  fireEvent.paste(document.body, { clipboardData: fakeDataTransfer({ files: [png] }) });
  await waitFor(() => expect(r.store.getState().decoded).not.toBeNull());
  return r;
}
const series = (r: Awaited<ReturnType<typeof setup>>) => r.store.getState().history.present.series;

test('yeni seri ekler ve etkin yapar', async () => {
  const r = await setup();
  fireEvent.click(screen.getByRole('button', { name: '+ Yeni seri' }));
  fireEvent.click(screen.getByRole('button', { name: '+ Yeni seri' }));
  expect(series(r).map(s => s.name)).toEqual(['Seri 1', 'Seri 2']);
  const rows = screen.getAllByTestId('series-row');
  expect(rows[1]).toHaveAttribute('aria-current', 'true');
  fireEvent.click(within(rows[0]).getByText('Seri 1'));
  expect(r.store.getState().activeSeriesId).toBe(series(r)[0].id);
});

test('çift tıkla ad düzenlenir; boş ad eskiye döner', async () => {
  const r = await setup();
  fireEvent.click(screen.getByRole('button', { name: '+ Yeni seri' }));
  fireEvent.doubleClick(screen.getByText('Seri 1'));
  const input = screen.getByLabelText('Seri adı');
  fireEvent.change(input, { target: { value: 'Numune A' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(series(r)[0].name).toBe('Numune A');
  fireEvent.doubleClick(screen.getByText('Numune A'));
  fireEvent.change(screen.getByLabelText('Seri adı'), { target: { value: '   ' } });
  fireEvent.blur(screen.getByLabelText('Seri adı'));
  expect(series(r)[0].name).toBe('Numune A');
  expect(screen.getByText('Numune A')).toBeInTheDocument();
});

test('renk, görünürlük ve kilit', async () => {
  const r = await setup();
  fireEvent.click(screen.getByRole('button', { name: '+ Yeni seri' }));
  fireEvent.change(screen.getByLabelText('Renk'), { target: { value: '#123456' } });
  expect(series(r)[0].color).toBe('#123456');
  fireEvent.click(screen.getByRole('button', { name: 'Gizle' }));
  expect(series(r)[0].visible).toBe(false);
  expect(screen.getByRole('button', { name: 'Göster' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Kilitle' }));
  expect(series(r)[0].locked).toBe(true);
  expect(screen.getByRole('button', { name: 'Kilidi aç' })).toHaveAttribute('aria-pressed', 'true');
});

test('parçası olan seriyi silerken onay sorar', async () => {
  const r = await setup();
  act(() => {
    r.store.getState().setTool('point');
    r.store.getState().drawClick({ x: 5, y: 5 }, 1);
  });
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  fireEvent.click(screen.getByRole('button', { name: 'Seriyi sil' }));
  expect(series(r)).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Seriyi sil' }));
  expect(series(r)).toHaveLength(0);
  expect(confirm).toHaveBeenCalledWith('"Seri 1" serisi ve tüm parçaları silinsin mi?');
  confirm.mockRestore();
});

test('parça listesi satırına tık parçayı seçer', async () => {
  const r = await setup();
  act(() => {
    const s = r.store.getState();
    s.setTool('line');
    s.drawClick({ x: 0, y: 0 }, 1);
    s.drawClick({ x: 100, y: 0 }, 1);
    s.clearSelection();
  });
  fireEvent.click(screen.getByRole('button', { name: 'Doğru · N=10' }));
  expect(r.store.getState().selection.parts).toHaveLength(1);
});

describe('parça satırı: gizle, sil, vurgu', () => {
  async function twoParts() {
    const r = await setup();
    act(() => {
      const s = r.store.getState();
      s.setTool('line');
      s.drawClick({ x: 0, y: 0 }, 1);
      s.drawClick({ x: 100, y: 0 }, 1);
      s.setTool('point');
      s.drawClick({ x: 50, y: 50 }, 1);
      s.clearSelection();
    });
    return r;
  }
  const parts = (r: Awaited<ReturnType<typeof setup>>) => series(r)[0].parts;

  test('gizle düğmesi parçayı gizler ve seçimden çıkarır; tekrar basınca gösterir', async () => {
    const r = await twoParts();
    fireEvent.click(screen.getByRole('button', { name: 'Doğru · N=10' }));
    expect(r.store.getState().selection.parts).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Doğru · N=10 parçasını gizle' }));
    expect(parts(r)[0].hidden).toBe(true);
    expect(r.store.getState().selection.parts).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Doğru · N=10' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Doğru · N=10 parçasını göster' }));
    expect(parts(r)[0].hidden).toBeUndefined();
  });

  test('sil düğmesi yalnız o parçayı siler; Ctrl+Z geri getirir', async () => {
    const r = await twoParts();
    fireEvent.click(screen.getByRole('button', { name: 'Doğru · N=10 parçasını sil' }));
    expect(parts(r).map(p => p.type)).toEqual(['points']);
    act(() => r.store.getState().undo());
    expect(parts(r).map(p => p.type)).toEqual(['line', 'points']);
  });

  test('seçili parça satırı işaretlenir', async () => {
    await twoParts();
    const btn = screen.getByRole('button', { name: 'Noktalar · 1' });
    fireEvent.click(btn);
    expect(btn).toHaveAttribute('aria-pressed', 'true');
    expect(btn.closest('li')).toHaveClass('selected');
  });
});
