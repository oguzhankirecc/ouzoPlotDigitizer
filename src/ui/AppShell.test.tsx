import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { createHistory } from '../core/history';
import { createProject, createSeries } from '../core/model';
import { fakeDataTransfer } from '../test/dataTransfer';
import { renderApp } from '../test/renderApp';
import { AppShell } from './AppShell';

const png = (name = 'p.png') => new File([new Uint8Array([1])], name, { type: 'image/png' });
const settle = () => act(() => new Promise(r => setTimeout(r, 20)));

test('boş durum ve durum çubuğu', () => {
  renderApp(<AppShell />, 'tr');
  expect(screen.getByText('Görseli buraya sürükle, Ctrl+V ile yapıştır veya aç')).toBeInTheDocument();
  expect(screen.getByText('Kalibre değil')).toBeInTheDocument();
  expect(screen.getByText('Henüz seri yok')).toBeInTheDocument();
  expect(screen.getByTestId('cursor-readout')).toHaveTextContent('—');
});

test('Ctrl+V ile görsel yüklenir; zoom yüzdesi görünür', async () => {
  const { store } = renderApp(<AppShell />, 'tr');
  fireEvent.paste(document.body, { clipboardData: fakeDataTransfer({ files: [png()] }) });
  await waitFor(() => expect(store.getState().history.present.image?.name).toBe('p.png'));
  expect(screen.getByTestId('zoom-readout').textContent).toMatch(/^%\d+$/);
  expect(screen.queryByText('Görseli buraya sürükle, Ctrl+V ile yapıştır veya aç')).toBeNull();
});

test('dosya seçiciyle görsel yüklenir', async () => {
  const { store } = renderApp(<AppShell />, 'tr');
  fireEvent.change(screen.getByTestId('file-input'), { target: { files: [png('secilen.png')] } });
  await waitFor(() => expect(store.getState().history.present.image?.name).toBe('secilen.png'));
});

test('metin kutusundayken yapıştırma görsel yüklemez', async () => {
  const { store } = renderApp(<AppShell />, 'tr');
  const input = document.createElement('input'); document.body.appendChild(input); input.focus();
  fireEvent.paste(input, { clipboardData: fakeDataTransfer({ files: [png()] }) });
  await settle();
  expect(store.getState().history.present.image).toBeNull();
  input.remove();
});

test('panoda görsel yoksa sessizce yok sayılır', async () => {
  const { store } = renderApp(<AppShell />, 'tr');
  fireEvent.paste(document.body, { clipboardData: fakeDataTransfer({ text: 'merhaba' }) });
  await settle();
  expect(store.getState().history.present.image).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
});

test('görsel olmayan dosya bırakılınca hata gösterilir, proje bozulmaz', async () => {
  const { store } = renderApp(<AppShell />, 'tr');
  fireEvent.drop(screen.getByTestId('canvas-area'), { dataTransfer: fakeDataTransfer({ files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })] }) });
  expect(await screen.findByRole('alert')).toHaveTextContent('Bu dosya bir görsel değil.');
  expect(store.getState().history.present.image).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Kapat' }));
  expect(screen.queryByRole('alert')).toBeNull();
});

test('görsel bırakılınca yüklenir', async () => {
  const { store } = renderApp(<AppShell />, 'tr');
  fireEvent.drop(screen.getByTestId('canvas-area'), { dataTransfer: fakeDataTransfer({ files: [png('birakilan.png')] }) });
  await waitFor(() => expect(store.getState().history.present.image?.name).toBe('birakilan.png'));
});

test('mevcut çalışma varken onay reddedilirse görsel değişmez', async () => {
  const { store } = renderApp(<AppShell />, 'tr');
  act(() => store.setState({ history: createHistory({ ...createProject(), image: { name: 'eski.png', dataUrl: 'data:,' }, series: [createSeries('A', '#000')] }) }));
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  fireEvent.paste(document.body, { clipboardData: fakeDataTransfer({ files: [png()] }) });
  await settle();
  expect(confirm).toHaveBeenCalledWith('Yeni görsel mevcut çalışmayı silecek. Devam edilsin mi?');
  expect(store.getState().history.present.image?.name).toBe('eski.png');
  confirm.mockRestore();
});

test('araç çubuğu: sığdır, %100, yakınlaştır, uzaklaştır', async () => {
  const { store } = renderApp(<AppShell />, 'tr');
  fireEvent.paste(document.body, { clipboardData: fakeDataTransfer({ files: [png()] }) });
  await waitFor(() => expect(store.getState().decoded).not.toBeNull());
  const fitScale = store.getState().viewport.scale;
  fireEvent.click(screen.getByRole('button', { name: '%100' }));
  expect(store.getState().viewport.scale).toBe(1);
  fireEvent.click(screen.getByRole('button', { name: 'Yakınlaştır' }));
  expect(store.getState().viewport.scale).toBeCloseTo(1.25, 9);
  fireEvent.click(screen.getByRole('button', { name: 'Uzaklaştır' }));
  expect(store.getState().viewport.scale).toBeCloseTo(1, 9);
  fireEvent.click(screen.getByRole('button', { name: 'Sığdır' }));
  expect(store.getState().viewport.scale).toBe(fitScale);
});

test('imleç durum çubuğunda görsel pikseli olarak görünür', async () => {
  const { store } = renderApp(<AppShell />, 'tr');
  fireEvent.paste(document.body, { clipboardData: fakeDataTransfer({ files: [png()] }) });
  await waitFor(() => expect(store.getState().decoded).not.toBeNull());
  act(() => store.getState().setCursor({ x: 123.44, y: 56.66 }));
  expect(screen.getByTestId('cursor-readout')).toHaveTextContent('x 123.4 · y 56.7 px');
});

test('İngilizce arayüz', () => {
  renderApp(<AppShell />, 'en');
  expect(screen.getByRole('button', { name: 'Fit' })).toBeInTheDocument();
  expect(screen.getByText('Not calibrated')).toBeInTheDocument();
});

test('tuval dışına bırakılan görsel de yüklenir; tarayıcının varsayılanı engellenir', async () => {
  const { store } = renderApp(<AppShell />, 'tr');
  const panel = screen.getByText('Henüz seri yok');
  expect(fireEvent.dragOver(panel, { dataTransfer: fakeDataTransfer({ files: [png()] }) })).toBe(false);
  expect(fireEvent.drop(panel, { dataTransfer: fakeDataTransfer({ files: [png('kenar.png')] }) })).toBe(false);
  await waitFor(() => expect(store.getState().history.present.image?.name).toBe('kenar.png'));
});
