import { act, fireEvent, waitFor } from '@testing-library/react';
import type { LinePart } from '../core/types';
import { fakeDataTransfer } from '../test/dataTransfer';
import { renderApp } from '../test/renderApp';
import { AppShell } from './AppShell';

const png = new File([new Uint8Array([1])], 'p.png', { type: 'image/png' });

async function setup() {
  const r = renderApp(<AppShell />, 'tr');
  fireEvent.paste(document.body, { clipboardData: fakeDataTransfer({ files: [png] }) });
  await waitFor(() => expect(r.store.getState().decoded).not.toBeNull());
  return r;
}
async function calibrated() {
  const r = await setup();
  const s = r.store.getState();
  act(() => {
    for (const p of [{ x: 100, y: 700 }, { x: 900, y: 700 }, { x: 100, y: 690 }, { x: 100, y: 100 }]) s.placeCalPoint(p);
    for (const [k, t] of [['x1', '0'], ['x2', '10'], ['y1', '0'], ['y2', '60']] as const) s.setCalValue(k, t);
    s.commitCal();
  });
  return r;
}
const key = (k: string, opts: Record<string, unknown> = {}, target: Element = document.body) =>
  fireEvent.keyDown(target, { key: k, ...opts });

test('C kalibrasyon, V seç aracını açar', async () => {
  const { store } = await setup();
  key('v');
  expect(store.getState().tool).toBe('select');
  key('C');
  expect(store.getState().tool).toBe('calibrate');
  key('v', { ctrlKey: true });
  expect(store.getState().tool).toBe('calibrate');
});

test('görsel yokken araç kısayolları yok sayılır', () => {
  const { store } = renderApp(<AppShell />, 'tr');
  key('c');
  expect(store.getState().tool).toBe('select');
});

test('ok tuşu seçili noktayı ekran pikseli kadar kaydırır', async () => {
  const { store } = await calibrated();
  const at = (scale: number) => {
    act(() => store.setState({ viewport: { scale, offsetX: 0, offsetY: 0 } }));
    act(() => store.getState().selectCal('x1'));
    const a = store.getState().calDraft!.points.x1!;
    expect(key('ArrowRight')).toBe(false);
    const b = store.getState().calDraft!.points.x1!;
    key('ArrowDown', { shiftKey: true });
    const c = store.getState().calDraft!.points.x1!;
    return [b.x - a.x, c.y - b.y];
  };
  const [dx1, dy1] = at(0.1);
  expect(dx1).toBeCloseTo(10, 9);
  expect(dy1).toBeCloseTo(100, 9);
  const [dx2, dy2] = at(32);
  expect(dx2).toBeCloseTo(1 / 32, 9);
  expect(dy2).toBeCloseTo(10 / 32, 9);
  expect(store.getState().history.present.calibration?.x.p1).toEqual(store.getState().calDraft!.points.x1);
});

test('seçim yokken oklar hiçbir şey yapmaz', async () => {
  const { store } = await calibrated();
  expect(store.getState().selectedCal).toBe('y2');
  act(() => store.getState().selectCal(null));
  const h = store.getState().history;
  expect(key('ArrowLeft')).toBe(true);
  expect(store.getState().history).toBe(h);
});

test('metin kutusundayken oklar, C, V, Esc ve Ctrl+Z kısayol olarak çalışmaz', async () => {
  const { store } = await calibrated();
  act(() => store.getState().selectCal('x1'));
  const input = document.createElement('input');
  document.body.appendChild(input);
  const h = store.getState().history;
  const draft = store.getState().calDraft;
  for (const [k, o] of [['ArrowRight', {}], ['v', {}], ['c', {}], ['Escape', {}], ['z', { ctrlKey: true }]] as const) {
    expect(key(k, o, input)).toBe(true);
  }
  expect(store.getState().tool).toBe('calibrate');
  expect(store.getState().selectedCal).toBe('x1');
  expect(store.getState().history).toBe(h);
  expect(store.getState().calDraft).toBe(draft);
  input.remove();
});

test('Esc önce seçimi kaldırır, sonra araçtan çıkar', async () => {
  const { store } = await calibrated();
  act(() => store.getState().selectCal('y2'));
  key('Escape');
  expect(store.getState().selectedCal).toBeNull();
  expect(store.getState().tool).toBe('calibrate');
  key('Escape');
  expect(store.getState().tool).toBe('select');
});

test('Ctrl+Z ve Ctrl+Y / Ctrl+Shift+Z kalibrasyonu geri alır ve yineler', async () => {
  const { store } = await calibrated();
  expect(key('z', { ctrlKey: true })).toBe(false);
  expect(store.getState().history.present.calibration).toBeNull();
  key('y', { ctrlKey: true });
  expect(store.getState().history.present.calibration?.y.v2).toBe(60);
  key('z', { ctrlKey: true });
  key('Z', { ctrlKey: true, shiftKey: true });
  expect(store.getState().history.present.calibration?.y.v2).toBe(60);
});

describe('çizim ve seçim kısayolları', () => {
  async function withLine() {
    const r = await setup();
    act(() => {
      const s = r.store.getState();
      s.setTool('line');
      s.drawClick({ x: 100, y: 500 }, 1);
      s.drawClick({ x: 900, y: 500 }, 1);
    });
    return r;
  }
  const L = (r: Awaited<ReturnType<typeof setup>>) => r.store.getState().history.present.series[0].parts[0] as LinePart;

  test('P, L, S araçları', async () => {
    const { store } = await setup();
    key('p'); expect(store.getState().tool).toBe('point');
    key('l'); expect(store.getState().tool).toBe('line');
    key('s'); expect(store.getState().tool).toBe('spline');
  });

  test('Enter eğriyi bitirir', async () => {
    const { store } = await setup();
    act(() => {
      store.getState().setTool('spline');
      store.getState().drawClick({ x: 0, y: 0 }, 1);
      store.getState().drawClick({ x: 50, y: 50 }, 1);
    });
    key('Enter');
    expect(store.getState().history.present.series[0].parts).toHaveLength(1);
  });

  test('Esc sırası: çizim → seçim → araç', async () => {
    const r = await withLine();
    act(() => r.store.getState().drawClick({ x: 5, y: 5 }, 1));
    expect(r.store.getState().drawing).not.toBeNull();
    key('Escape');
    expect(r.store.getState().drawing).toBeNull();
    expect(r.store.getState().selection.parts).toHaveLength(1);
    key('Escape');
    expect(r.store.getState().selection.parts).toHaveLength(0);
    expect(r.store.getState().tool).toBe('line');
    key('Escape');
    expect(r.store.getState().tool).toBe('select');
  });

  test('ok tuşu seçimi ekran pikseliyle kaydırır; basılı tutma tek girdi', async () => {
    const r = await withLine();
    act(() => r.store.setState({ viewport: { scale: 2, offsetX: 0, offsetY: 0 } }));
    const n = r.store.getState().history.past.length;
    for (let i = 0; i < 5; i++) expect(key('ArrowRight')).toBe(false);
    key('ArrowDown', { shiftKey: true });
    expect(L(r).ends[0].x).toBeCloseTo(100 + 5 * 0.5, 9);
    expect(L(r).ends[0].y).toBeCloseTo(500 + 5, 9);
    expect(r.store.getState().history.past).toHaveLength(n + 1);
  });

  test('Delete seçimi siler', async () => {
    const r = await withLine();
    expect(key('Delete')).toBe(false);
    expect(r.store.getState().history.present.series[0].parts).toHaveLength(0);
  });

  test('+ ve − seçili parçanın N\'ini değiştirir', async () => {
    const r = await withLine();
    key('+'); key('=');
    expect(L(r).n).toBe(12);
    key('-');
    expect(L(r).n).toBe(11);
  });

  test('metin kutusunda çizim/seçim kısayolları çalışmaz', async () => {
    const r = await withLine();
    const input = document.createElement('input');
    document.body.appendChild(input);
    const h = r.store.getState().history;
    for (const k of ['Delete', 'Backspace', '+', '-', 'ArrowLeft', 'p', 'Enter', 'Escape']) expect(key(k, {}, input)).toBe(true);
    expect(r.store.getState().history).toBe(h);
    expect(r.store.getState().tool).toBe('line');
    expect(r.store.getState().selection.parts).toHaveLength(1);
    input.remove();
  });
});

test('F serbest çizim aracını açar; metin alanındayken açmaz; Esc çizimi iptal eder', async () => {
  const { store } = await setup();
  key('f');
  expect(store.getState().tool).toBe('freehand');
  act(() => { store.getState().beginStroke({ x: 10, y: 10 }); });
  expect(store.getState().drawing).not.toBeNull();
  key('Escape');
  expect(store.getState().drawing).toBeNull();
  act(() => store.getState().setTool('select'));
  const input = document.createElement('input');
  document.body.appendChild(input);
  key('f', {}, input);
  expect(store.getState().tool).toBe('select');
  input.remove();
});

test('I damlalığı açar, G snap aç/kapa; metin alanında ve modal açıkken etkisiz', async () => {
  const { store } = await setup();
  key('i');
  expect(store.getState().tool).toBe('eyedropper');
  key('g');
  expect(store.getState().snapEnabled).toBe(true);
  key('g');
  expect(store.getState().snapEnabled).toBe(false);
  act(() => store.getState().setTool('select'));
  const input = document.createElement('input');
  document.body.appendChild(input);
  key('i', {}, input);
  key('g', {}, input);
  input.remove();
  const modal = document.createElement('div');
  modal.setAttribute('data-modal', '');
  document.body.appendChild(modal);
  key('i');
  key('g');
  modal.remove();
  expect(store.getState().tool).toBe('select');
  expect(store.getState().snapEnabled).toBe(false);
});
