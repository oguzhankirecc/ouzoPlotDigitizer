import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { createProject, createSeries, lineOf } from '../core/model';
import type { Calibration, Project } from '../core/types';
import { renderApp } from '../test/renderApp';
import { AppShell } from './AppShell';
import { downloadText } from './download';

vi.mock('./download', () => ({ downloadText: vi.fn() }));

const identity: Calibration = {
  x: { p1: { x: 0, y: 0 }, v1: 0, p2: { x: 1, y: 0 }, v2: 1, scale: 'linear' },
  y: { p1: { x: 0, y: 0 }, v1: 0, p2: { x: 0, y: 1 }, v2: 1, scale: 'linear' },
};
const image = { name: 'grafik.png', dataUrl: 'data:image/png;base64,AA' };
const withLine = (over: Partial<Project> = {}): Project => ({
  ...createProject(), image, calibration: identity,
  series: [{ ...createSeries('A', '#000'), id: 'A', parts: [{ ...lineOf({ x: 0, y: 0 }, { x: 1.5, y: 2.5 }, 2), id: 'L' }] }],
  ...over,
});
async function setup(p: Project = withLine(), lang: 'tr' | 'en' = 'tr') {
  const r = renderApp(<AppShell />, lang);
  await act(() => r.store.getState().loadProject(p));
  fireEvent.click(screen.getByRole('button', { name: lang === 'tr' ? 'Dışa aktar' : 'Export' }));
  return r;
}
const preview = () => screen.getByTestId('export-preview').textContent ?? '';
const clipboard = (writeText: (t: string) => Promise<void>) =>
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

beforeEach(() => { vi.mocked(downloadText).mockClear(); });

test('kalibresizde uyarı görünür, düğmeler pasif', async () => {
  await setup(withLine({ calibration: null }));
  expect(screen.getByText('Dışa aktarmak için önce eksenleri kalibre et.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Panoya kopyala' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'CSV indir' })).toBeDisabled();
});

test('kalibreli ama noktasızsa uyarı ve pasif düğmeler', async () => {
  await setup(withLine({ series: [] }));
  expect(screen.getByText('Dışa aktarılacak nokta yok.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'CSV indir' })).toBeDisabled();
});

test('önizleme: düzen, ondalık ve basamak ayarlara uyar', async () => {
  const r = await setup();
  expect(preview().split('\n')[0]).toBe('A x\tA y');
  fireEvent.change(screen.getByLabelText('Düzen'), { target: { value: 'long' } });
  expect(preview().split('\n')[0]).toBe('series\tx\ty');
  fireEvent.change(screen.getByLabelText('Ondalık ayırıcı'), { target: { value: ',' } });
  expect(preview()).toContain('A\t1,500000\t2,500000');
  const digits = screen.getByLabelText('Basamak') as HTMLInputElement;
  fireEvent.change(digits, { target: { value: '2' } });
  fireEvent.blur(digits);
  expect(preview()).toContain('A\t1,50\t2,50');
  expect(r.store.getState().exportSettings).toEqual({ decimal: ',', digits: 2, layout: 'long' });
  expect(screen.getByText(/3 satır/)).toBeInTheDocument();
});

test('basamak kutusu: geçersiz eskiye döner, aşırı değer 15 olur', async () => {
  const r = await setup();
  const box = () => screen.getByLabelText('Basamak') as HTMLInputElement;
  for (const bad of ['abc', '', '-1', '2.5']) {
    fireEvent.change(box(), { target: { value: bad } });
    fireEvent.blur(box());
    expect(box().value).toBe('6');
  }
  fireEvent.change(box(), { target: { value: '99999' } });
  fireEvent.blur(box());
  expect(box().value).toBe('15');
  expect(r.store.getState().exportSettings.digits).toBe(15);
});

test('panoya kopyala: sekmeli metin, BOM yok; düğme "Kopyalandı ✓" olur', async () => {
  const write = vi.fn().mockResolvedValue(undefined);
  clipboard(write);
  await setup();
  fireEvent.click(screen.getByRole('button', { name: 'Panoya kopyala' }));
  await waitFor(() => expect(write).toHaveBeenCalled());
  const text = write.mock.calls[0][0] as string;
  expect(text.startsWith('A x\tA y\r\n')).toBe(true);
  expect(text.includes('﻿')).toBe(false);
  expect(await screen.findByRole('button', { name: 'Kopyalandı ✓' })).toBeInTheDocument();
});

test('pano reddederse hata çıkar, pencere açık kalır', async () => {
  clipboard(vi.fn().mockRejectedValue(new Error('izin yok')));
  const r = await setup();
  fireEvent.click(screen.getByRole('button', { name: 'Panoya kopyala' }));
  await waitFor(() => expect(r.store.getState().error).toBe('error.clipboardFailed'));
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

test('CSV indir: dosya adı, BOM; ondalık virgülse ayırıcı noktalı virgül', async () => {
  const r = await setup();
  act(() => r.store.getState().setExportSettings({ decimal: ',', digits: 1 }));
  fireEvent.click(screen.getByRole('button', { name: 'CSV indir' }));
  const [name, text, mime] = vi.mocked(downloadText).mock.calls[0];
  expect(name).toBe('grafik.csv');
  expect(mime).toContain('text/csv');
  expect(text.startsWith('﻿"A x";"A y"'.replace(/"/g, ''))).toBe(true);
  expect(text).toContain('0,0;0,0');
});

test('Esc ve Kapat pencereyi kapatır; açıkken kısayollar çalışmaz', async () => {
  const r = await setup();
  fireEvent.keyDown(window, { key: 'l' });
  expect(r.store.getState().tool).toBe('select');
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Dışa aktar' }));
  fireEvent.click(screen.getByRole('button', { name: 'Kapat' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('İngilizce', async () => {
  await setup(withLine(), 'en');
  expect(screen.getByRole('dialog', { name: 'Export' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Copy to clipboard' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Download CSV' })).toBeInTheDocument();
});

test('belirli x değerlerinde örnekleme: liste ve önizleme', async () => {
  await setup();
  fireEvent.change(screen.getByLabelText('Örnekleme'), { target: { value: 'x' } });
  expect(screen.getByRole('status')).toHaveTextContent('x değerlerini yaz');
  fireEvent.change(screen.getByLabelText('x değerleri'), { target: { value: '0:0.5:1' } });
  expect(preview()).toBe('x\tA\n0.000000\t0.000000\n0.500000\t0.833333\n1.000000\t1.666667');
});

test('belirli x: geçersiz sayı uyarısı ve eğri dışı boş hücre', async () => {
  await setup();
  fireEvent.change(screen.getByLabelText('Örnekleme'), { target: { value: 'x' } });
  fireEvent.change(screen.getByLabelText('x değerleri'), { target: { value: '0.5 abc' } });
  expect(screen.getByRole('status')).toHaveTextContent('"abc" sayı değil');
  fireEvent.change(screen.getByLabelText('x değerleri'), { target: { value: '0.5 9' } });
  expect(screen.getByText(/1 hücrede eğri yok/)).toBeInTheDocument();
});
