import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { renderApp } from '../test/renderApp';
import { fakeDataTransfer } from '../test/dataTransfer';
import { redLineImage } from '../test/pixels';
import { AppShell } from './AppShell';

const png = new File([new Uint8Array([1])], 'p.png', { type: 'image/png' });
async function setup(lang: 'tr' | 'en' = 'tr', readPixels = () => redLineImage()) {
  const r = renderApp(<AppShell />, lang, { width: 200, height: 200 }, { readPixels });
  fireEvent.paste(document.body, { clipboardData: fakeDataTransfer({ files: [png] }) });
  await waitFor(() => expect(r.store.getState().decoded).not.toBeNull());
  return r;
}
const slider = () => screen.getByLabelText('Tolerans') as HTMLInputElement;

test('araç çubuğu: Damlalık ve Snap düğmeleri', async () => {
  const r = await setup();
  const eye = screen.getByRole('button', { name: 'Damlalık (I)' });
  const snap = screen.getByRole('button', { name: 'Snap (G)' });
  expect(eye).toHaveAttribute('aria-pressed', 'false');
  expect(snap).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(eye);
  expect(r.store.getState().tool).toBe('eyedropper');
  expect(eye).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(snap);
  expect(r.store.getState().snapEnabled).toBe(true);
  expect(snap).toHaveAttribute('aria-pressed', 'true');
});

test('görsel yokken düğmeler pasif', () => {
  renderApp(<AppShell />, 'tr');
  expect(screen.getByRole('button', { name: 'Damlalık (I)' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Snap (G)' })).toBeDisabled();
});

test('renk kartı yalnız Damlalıkta; renk yokken ipucu', async () => {
  const r = await setup();
  expect(screen.queryByTestId('color-card')).toBeNull();
  act(() => r.store.getState().setTool('eyedropper'));
  expect(screen.getByTestId('color-card')).toHaveTextContent('Görselde çizginin rengine tıkla');
  expect(screen.queryByLabelText('Tolerans')).toBeNull();
});

test('renk seçilince renk kutusu, kaydırıcı ve eşleşen piksel sayısı', async () => {
  const r = await setup();
  act(() => r.store.getState().setTool('eyedropper'));
  act(() => r.store.getState().pickColor({ x: 50, y: 100 }));
  const card = screen.getByTestId('color-card');
  expect(screen.getByRole('img', { name: 'Seçilen renk' })).toBeInTheDocument();
  expect(card).toHaveTextContent('#ff0000');
  expect(slider()).toHaveAttribute('min', '0');
  expect(slider()).toHaveAttribute('max', '100');
  expect(slider().value).toBe('25');
  await waitFor(() => expect(card).toHaveTextContent('600 piksel eşleşiyor'));
  fireEvent.change(slider(), { target: { value: '60' } });
  expect(r.store.getState().history.present.series[0].detect?.tolerance).toBe(60);
});

test('İngilizce metinler', async () => {
  const r = await setup('en');
  act(() => r.store.getState().setTool('eyedropper'));
  expect(screen.getByTestId('color-card')).toHaveTextContent("Click the line's colour in the image");
  act(() => r.store.getState().pickColor({ x: 50, y: 100 }));
  await waitFor(() => expect(screen.getByTestId('color-card')).toHaveTextContent('600 matching pixels'));
  expect(screen.getByRole('button', { name: 'Eyedropper (I)' })).toBeInTheDocument();
});

test('pikseller okunamazsa damlalık tıkı hata gösterir', async () => {
  const r = await setup('tr', () => { throw new Error('tainted'); });
  act(() => r.store.getState().setTool('eyedropper'));
  act(() => r.store.getState().pickColor({ x: 50, y: 100 }));
  expect(screen.getByText('Görselin pikselleri okunamadı; renk araçları kullanılamaz.')).toBeInTheDocument();
});

test('görseldeki baskın renkler hazır kutu olarak gelir; tık rengi seçer', async () => {
  const r = await setup();
  act(() => r.store.getState().setTool('eyedropper'));
  const swatch = screen.getByRole('button', { name: '#ff0000 rengini kullan' });
  expect(swatch).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(swatch);
  expect(r.store.getState().history.present.series[0].detect?.color).toBe('#ff0000');
  expect(swatch).toHaveAttribute('aria-pressed', 'true');
});
