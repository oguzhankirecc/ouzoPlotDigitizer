import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { createProject, createSeries, lineOf } from '../core/model';
import { parseProject, serializeProject } from '../core/projectFile';
import type { Project } from '../core/types';
import { renderApp } from '../test/renderApp';
import { AppShell } from './AppShell';
import { downloadText } from './download';

vi.mock('./download', () => ({ downloadText: vi.fn() }));

const image = { name: 'grafik.png', dataUrl: 'data:image/png;base64,AA' };
const sample = (): Project => ({
  ...createProject(), image,
  series: [{ ...createSeries('A', '#e8590c'), id: 'A', parts: [{ ...lineOf({ x: 0, y: 0 }, { x: 10, y: 10 }), id: 'L' }] }],
  export: { decimal: ',', digits: 3, layout: 'long' },
});
const file = (text: string) => new File([text], 'p.json', { type: 'application/json' });
const open = (text: string) => fireEvent.change(screen.getByTestId('project-input'), { target: { files: [file(text)] } });
const settle = () => act(() => new Promise(r => setTimeout(r, 20)));

beforeEach(() => { vi.mocked(downloadText).mockClear(); });

test('görsel yokken Kaydet ve Dışa aktar pasif, Proje aç aktif', () => {
  renderApp(<AppShell />);
  expect(screen.getByRole('button', { name: 'Kaydet' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Dışa aktar' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Proje aç' })).toBeEnabled();
});

test('Kaydet proje dosyasını indirir; içerik güncel ayarları taşır', async () => {
  const r = renderApp(<AppShell />);
  await act(() => r.store.getState().loadProject(sample()));
  act(() => r.store.getState().setExportSettings({ digits: 2 }));
  fireEvent.click(screen.getByRole('button', { name: 'Kaydet' }));
  const [name, text, mime] = vi.mocked(downloadText).mock.calls[0];
  expect(name).toBe('grafik.ouzoplot.json');
  expect(mime).toBe('application/json');
  const p = parseProject(text);
  expect(p.export).toEqual({ decimal: ',', digits: 2, layout: 'long' });
  expect(p.series).toHaveLength(1);
});

test('Proje aç: geçerli dosya yüklenir', async () => {
  const r = renderApp(<AppShell />);
  open(serializeProject(sample()));
  await waitFor(() => expect(r.store.getState().history.present.series).toHaveLength(1));
  expect(r.store.getState().exportSettings.layout).toBe('long');
});

test('Proje aç: çalışma varken onay reddedilirse hiçbir şey olmaz', async () => {
  const r = renderApp(<AppShell />);
  await act(() => r.store.getState().loadProject(sample()));
  act(() => r.store.getState().addSeries('Yeni'));
  const h = r.store.getState().history;
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  open(serializeProject({ ...sample(), series: [] }));
  await settle();
  expect(confirm).toHaveBeenCalled();
  expect(r.store.getState().history).toBe(h);
  confirm.mockRestore();
});

test.each([
  ['bozuk JSON', 'bozuk{', 'Proje dosyası geçersiz.'],
  ['başka biçim', '{"format":"x"}', 'Proje dosyası geçersiz.'],
  ['yeni sürüm', JSON.stringify({ ...JSON.parse(serializeProject(sample())), version: 99 }), 'Proje daha yeni bir sürümle kaydedilmiş.'],
  ['görselsiz', serializeProject({ ...sample(), image: null }), 'Projede görsel yok.'],
])('Proje aç: %s → hata, çalışma ve geçmiş aynen kalır', async (_n, text, message) => {
  const r = renderApp(<AppShell />);
  await act(() => r.store.getState().loadProject(sample()));
  const h = r.store.getState().history;
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  open(text);
  expect(await screen.findByRole('alert')).toHaveTextContent(message);
  expect(r.store.getState().history).toBe(h);
  vi.restoreAllMocks();
});

test('İngilizce düğme adları', () => {
  renderApp(<AppShell />, 'en');
  expect(screen.getByRole('button', { name: 'Open project' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Export' })).toBeInTheDocument();
});
