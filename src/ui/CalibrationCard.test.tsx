import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { fakeDataTransfer } from '../test/dataTransfer';
import { renderApp } from '../test/renderApp';
import { AppShell } from './AppShell';

const png = new File([new Uint8Array([1])], 'p.png', { type: 'image/png' });
const PTS = [{ x: 100, y: 700 }, { x: 900, y: 700 }, { x: 100, y: 700 }, { x: 100, y: 100 }];

async function setup(lang: 'tr' | 'en' = 'tr') {
  const r = renderApp(<AppShell />, lang, { width: 1000, height: 800 });
  fireEvent.paste(document.body, { clipboardData: fakeDataTransfer({ files: [png] }) });
  await waitFor(() => expect(r.store.getState().decoded).not.toBeNull());
  return r;
}
const field = (slot: string) => screen.getByLabelText(`${slot} değeri`) as HTMLInputElement;
const type = (slot: string, text: string) => {
  fireEvent.change(field(slot), { target: { value: text } });
  fireEvent.blur(field(slot));
};
async function calibrated() {
  const r = await setup();
  act(() => { for (const p of PTS) r.store.getState().placeCalPoint(p); });
  type('X1', '0'); type('X2', '10'); type('Y1', '0'); type('Y2', '60');
  return r;
}

test('boş taslakta ipucu ve yerleşme durumu', async () => {
  await setup();
  const card = screen.getByTestId('cal-card');
  expect(card).toHaveTextContent('Kalibrasyon');
  expect(card).toHaveTextContent('Görselde X1 noktasına tıkla');
  expect(screen.getAllByText(/yerleşmedi/)).toHaveLength(4);
});

test('değer odaktan çıkınca işlenir; kart uygulandı der', async () => {
  const { store } = await calibrated();
  expect(store.getState().history.present.calibration?.y.v2).toBe(60);
  expect(screen.getByTestId('cal-card')).toHaveTextContent('Kalibrasyon uygulandı ✓');
  expect(screen.getByTestId('cal-card')).toHaveTextContent('Noktaları sürükle veya seçip ok tuşlarıyla kaydır');
});

test('Enter da işler', async () => {
  const { store } = await calibrated();
  fireEvent.change(field('X2'), { target: { value: '20' } });
  expect(store.getState().history.present.calibration?.x.v2).toBe(10);
  fireEvent.keyDown(field('X2'), { key: 'Enter' });
  expect(store.getState().history.present.calibration?.x.v2).toBe(20);
});

test('geçersiz sayı: mesaj, proje değişmez', async () => {
  const { store } = await calibrated();
  const before = store.getState().history.present;
  type('X1', 'abc');
  expect(screen.getByTestId('cal-card')).toHaveTextContent('X1: geçerli bir sayı değil');
  expect(store.getState().history.present).toBe(before);
});

test('log eksende 0: mesaj, önceki kalibrasyon kalır', async () => {
  const { store } = await calibrated();
  const before = store.getState().history.present.calibration;
  fireEvent.change(screen.getByLabelText('X ekseni'), { target: { value: 'log' } });
  expect(screen.getByTestId('cal-card')).toHaveTextContent("X ekseni log: değerler 0'dan büyük olmalı");
  expect(store.getState().history.present.calibration).toBe(before);
});

test('yerleştirme sürerken bozuk sayı yine bildirilir, eksik değer bildirilmez', async () => {
  const { store } = await setup();
  act(() => store.getState().placeCalPoint(PTS[0]));
  expect(screen.queryByText(/değeri girilmedi/)).toBeNull();
  type('X1', '1,2,3');
  expect(screen.getByTestId('cal-card')).toHaveTextContent('X1: geçerli bir sayı değil');
});

test('Sıfırla ve Bitti', async () => {
  const { store } = await calibrated();
  fireEvent.click(screen.getByRole('button', { name: 'Sıfırla' }));
  expect(store.getState().history.present.calibration).toBeNull();
  expect(field('X1').value).toBe('');
  fireEvent.click(screen.getByRole('button', { name: 'Bitti' }));
  expect(store.getState().tool).toBe('select');
  expect(screen.queryByTestId('cal-card')).toBeNull();
});

test('İngilizce kart', async () => {
  await setup('en');
  expect(screen.getByTestId('cal-card')).toHaveTextContent('Calibration');
  expect(screen.getByLabelText('X1 value')).toBeInTheDocument();
});
