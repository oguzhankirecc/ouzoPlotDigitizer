import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { renderApp } from '../test/renderApp';
import { fakeDataTransfer } from '../test/dataTransfer';
import { redLineImage } from '../test/pixels';
import { AppShell } from './AppShell';

const png = new File([new Uint8Array([1])], 'p.png', { type: 'image/png' });
async function setup(lang: 'tr' | 'en' = 'tr') {
  const r = renderApp(<AppShell />, lang, { width: 200, height: 200 }, { readPixels: () => redLineImage() });
  fireEvent.paste(document.body, { clipboardData: fakeDataTransfer({ files: [png] }) });
  await waitFor(() => expect(r.store.getState().decoded).not.toBeNull());
  return r;
}
const detect = (r: Awaited<ReturnType<typeof setup>>) => r.store.getState().history.present.series[0]?.detect;

test('Otomatik (A) düğmesi; kart yalnız Otomatik araçta, renk kartıyla birlikte', async () => {
  const r = await setup();
  expect(screen.queryByTestId('auto-card')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Otomatik (A)' }));
  expect(r.store.getState().tool).toBe('auto');
  expect(screen.getByTestId('auto-card')).toHaveTextContent('Tıkla: renk seç · Sürükle: arama alanı');
  expect(screen.getByTestId('color-card')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Çıkar' })).toBeDisabled();
  expect(screen.getByTestId('auto-card')).toHaveTextContent('Tüm görsel');
});

test('A kısayolu', async () => {
  const r = await setup();
  fireEvent.keyDown(document.body, { key: 'a' });
  expect(r.store.getState().tool).toBe('auto');
});

test('mod seçimi, N yalnız ham modda, Çıkar parça ekler ve sonuç yazar', async () => {
  const r = await setup();
  act(() => { r.store.getState().setTool('auto'); r.store.getState().pickColor({ x: 50, y: 100 }); });
  expect(screen.queryByLabelText('Nokta sayısı (N)')).toBeNull();
  fireEvent.change(screen.getByLabelText('Mod'), { target: { value: 'raw' } });
  expect(detect(r)?.mode).toBe('raw');
  const n = screen.getByLabelText('Nokta sayısı (N)') as HTMLInputElement;
  expect(n.value).toBe('20');
  fireEvent.change(n, { target: { value: '7' } });
  fireEvent.keyDown(n, { key: 'Enter' });
  expect(detect(r)?.n).toBe(7);
  fireEvent.click(screen.getByRole('button', { name: 'Çıkar' }));
  await screen.findByTestId('auto-preview');
  expect(r.store.getState().history.present.series[0].parts).toHaveLength(0);
  fireEvent.click(screen.getByRole('button', { name: 'Seriye ekle' }));
  await screen.findByText('1 parça seriye eklendi');
  expect(r.store.getState().history.present.series[0].parts[0]).toMatchObject({ type: 'points' });
});

test('alan satırı ve Alanı temizle; bulunamadı mesajı', async () => {
  const r = await setup();
  act(() => { r.store.getState().setTool('auto'); r.store.getState().pickColor({ x: 50, y: 100 }); });
  act(() => r.store.getState().addRectArea({ x: 0, y: 0 }, { x: 120, y: 40 }));
  act(() => r.store.getState().addRectArea({ x: 0, y: 0 }, { x: 30, y: 30 }));
  expect(screen.getByTestId('area-summary')).toHaveTextContent('2 alan');
  fireEvent.click(screen.getByRole('button', { name: 'Çıkar' }));
  await screen.findByText('Bu renkte çizgi bulunamadı');
  fireEvent.click(screen.getByRole('button', { name: 'Sonuncuyu sil' }));
  expect(screen.getByTestId('area-summary')).toHaveTextContent('1 alan');
  fireEvent.click(screen.getByRole('button', { name: 'Fırça' }));
  expect(r.store.getState().areaTool).toBe('brush');
  expect(screen.getByRole('slider', { name: 'Fırça boyutu' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Tümünü temizle' }));
  expect(detect(r)?.areas).toBeUndefined();
  expect(screen.getByTestId('auto-card')).toHaveTextContent('Tüm görsel');
});

test('İngilizce metinler', async () => {
  const r = await setup('en');
  act(() => r.store.getState().setTool('auto'));
  expect(screen.getByRole('button', { name: 'Auto (A)' })).toBeInTheDocument();
  expect(screen.getByTestId('auto-card')).toHaveTextContent('Auto extraction');
  expect(screen.getByTestId('auto-card')).toHaveTextContent('Whole image');
  expect(screen.getByRole('button', { name: 'Extract' })).toBeInTheDocument();
});
