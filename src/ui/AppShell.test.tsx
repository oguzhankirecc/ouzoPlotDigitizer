import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { partSamples } from '../core/model';
import { imageToScreen } from '../canvas/viewport';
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

describe('kalibrasyon kabulü', () => {
  const clickImage = (store: ReturnType<typeof renderApp>['store'], p: { x: number; y: number }) => {
    const s = imageToScreen(store.getState().viewport, p);
    const canvas = screen.getByTestId('main-canvas');
    fireEvent.pointerDown(canvas, { button: 0, clientX: s.x, clientY: s.y, pointerId: 1 });
    fireEvent.pointerUp(canvas, { button: 0, clientX: s.x, clientY: s.y, pointerId: 1 });
  };
  const hover = (store: ReturnType<typeof renderApp>['store'], p: { x: number; y: number }) => {
    const s = imageToScreen(store.getState().viewport, p);
    fireEvent.pointerMove(screen.getByTestId('main-canvas'), { clientX: s.x, clientY: s.y });
  };
  const readout = () => {
    const m = /^x (\S+) · y (\S+)$/.exec(screen.getByTestId('cursor-readout').textContent ?? '');
    if (!m) throw new Error(`readout: ${screen.getByTestId('cursor-readout').textContent}`);
    return { x: Number(m[1]), y: Number(m[2]) };
  };
  async function calibrate(values: [string, string, string, string], xLog = false) {
    const r = renderApp(<AppShell />, 'tr', { width: 1000, height: 800 });
    fireEvent.paste(document.body, { clipboardData: fakeDataTransfer({ files: [png()] }) });
    await waitFor(() => expect(r.store.getState().decoded).not.toBeNull());
    for (const p of [{ x: 100, y: 700 }, { x: 900, y: 700 }, { x: 100, y: 700 }, { x: 100, y: 100 }]) clickImage(r.store, p);
    if (xLog) fireEvent.change(screen.getByLabelText('X ekseni'), { target: { value: 'log' } });
    ['X1', 'X2', 'Y1', 'Y2'].forEach((slot, i) => {
      const input = screen.getByLabelText(`${slot} değeri`);
      fireEvent.change(input, { target: { value: values[i] } });
      fireEvent.keyDown(input, { key: 'Enter' });
    });
    return r;
  }

  test('bilinen grafikte imleç değeri ±1 piksel doğrulukla', async () => {
    const { store } = await calibrate(['0', '10', '0', '60']);
    expect(screen.getByText('Kalibre ✓')).toBeInTheDocument();
    hover(store, { x: 500, y: 400 });
    expect(screen.getByTestId('cursor-readout')).toHaveTextContent(/^x 5 · y 30$/);
    hover(store, { x: 500.4, y: 400.4 });
    const r = readout();
    expect(Math.abs(r.x - 5)).toBeLessThanOrEqual(10 / 800);
    expect(Math.abs(r.y - 30)).toBeLessThanOrEqual(60 / 600);
  });

  test('log x ekseni', async () => {
    const { store } = await calibrate(['1', '1000', '0', '60'], true);
    hover(store, { x: 500, y: 400 });
    expect(readout().x).toBe(31.6228);
  });
});

test('kalibrasyonsuz okuma piksel, uyarı görünür', async () => {
  const { store } = renderApp(<AppShell />, 'tr');
  fireEvent.paste(document.body, { clipboardData: fakeDataTransfer({ files: [png()] }) });
  await waitFor(() => expect(store.getState().decoded).not.toBeNull());
  act(() => store.getState().setCursor({ x: 10, y: 20 }));
  expect(screen.getByTestId('cursor-readout')).toHaveTextContent('x 10.0 · y 20.0 px');
  expect(screen.getByText('Kalibre değil')).toHaveClass('warn');
});

test('araç düğmeleri', async () => {
  const { store } = renderApp(<AppShell />, 'tr');
  expect(screen.getByRole('button', { name: 'Kalibrasyon (C)' })).toBeDisabled();
  fireEvent.paste(document.body, { clipboardData: fakeDataTransfer({ files: [png()] }) });
  await waitFor(() => expect(store.getState().decoded).not.toBeNull());
  expect(screen.getByRole('button', { name: 'Kalibrasyon (C)' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Seç (V)' }));
  expect(store.getState().tool).toBe('select');
  expect(screen.getByRole('button', { name: 'Seç (V)' })).toHaveAttribute('aria-pressed', 'true');
});

test('kabul: doğru + eğri, tek tek tıklamadan, N=20 (6 tuval tıkı, 40 nokta)', async () => {
  const { store } = renderApp(<AppShell />, 'tr', { width: 1000, height: 800 });
  fireEvent.paste(document.body, { clipboardData: fakeDataTransfer({ files: [png()] }) });
  await waitFor(() => expect(store.getState().decoded).not.toBeNull());
  const canvas = screen.getByTestId('main-canvas');
  let clicks = 0;
  const click = (p: { x: number; y: number }) => {
    const s = imageToScreen(store.getState().viewport, p);
    fireEvent.pointerDown(canvas, { button: 0, clientX: s.x, clientY: s.y, pointerId: 1 });
    fireEvent.pointerUp(canvas, { button: 0, clientX: s.x, clientY: s.y, pointerId: 1 });
    clicks++;
  };
  fireEvent.click(screen.getByRole('button', { name: 'Doğru (L)' }));
  click({ x: 100, y: 700 }); click({ x: 400, y: 500 });
  const box = () => screen.getByLabelText('Nokta sayısı (N)');
  fireEvent.change(box(), { target: { value: '20' } }); fireEvent.keyDown(box(), { key: 'Enter' });
  fireEvent.click(screen.getByRole('button', { name: 'Eğri (S)' }));
  click({ x: 400, y: 500 }); click({ x: 600, y: 300 }); click({ x: 800, y: 250 }); click({ x: 900, y: 100 });
  fireEvent.keyDown(document.body, { key: 'Enter' });
  fireEvent.change(box(), { target: { value: '20' } }); fireEvent.keyDown(box(), { key: 'Enter' });
  const s = store.getState().history.present.series[0];
  expect(s.parts.map(p => [p.type, 'n' in p ? p.n : 0])).toEqual([['line', 20], ['spline', 20]]);
  expect(s.parts.flatMap(p => partSamples(s, p.id))).toHaveLength(40);
  expect(clicks).toBe(6);
});

test('çizim araç düğmeleri', async () => {
  const { store } = renderApp(<AppShell />, 'tr');
  fireEvent.paste(document.body, { clipboardData: fakeDataTransfer({ files: [png()] }) });
  await waitFor(() => expect(store.getState().decoded).not.toBeNull());
  for (const [name, tool] of [['Nokta (P)', 'point'], ['Doğru (L)', 'line'], ['Eğri (S)', 'spline'], ['Serbest (F)', 'freehand']] as const) {
    fireEvent.click(screen.getByRole('button', { name }));
    expect(store.getState().tool).toBe(tool);
    expect(screen.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
  }
});

test('İngilizce serbest çizim düğmesi', async () => {
  renderApp(<AppShell />, 'en');
  expect(screen.getByRole('button', { name: 'Freehand (F)' })).toBeInTheDocument();
});

test('tuvalin erişilebilir adı etkin aracı söyler; belge dili arayüz diliyle değişir', async () => {
  const r = renderApp(<AppShell />, 'tr');
  expect(screen.getByRole('img', { name: 'Grafik tuvali · Araç: Seç (V)' })).toBeInTheDocument();
  act(() => r.store.getState().setTool('auto'));
  expect(screen.getByRole('img', { name: 'Grafik tuvali · Araç: Otomatik (A)' })).toBeInTheDocument();
  expect(document.documentElement.lang).toBe('tr');
  fireEvent.click(screen.getByRole('button', { name: 'English' }));
  expect(document.documentElement.lang).toBe('en');
  expect(screen.getByRole('img', { name: 'Chart canvas · Tool: Auto (A)' })).toBeInTheDocument();
});
