import { act, fireEvent, screen } from '@testing-library/react';
import { createProject, createSeries, lineOf } from '../core/model';
import type { Calibration, Project } from '../core/types';
import { renderApp } from '../test/renderApp';
import { AppShell } from './AppShell';

const identity: Calibration = {
  x: { p1: { x: 0, y: 0 }, v1: 0, p2: { x: 1, y: 0 }, v2: 1, scale: 'linear' },
  y: { p1: { x: 0, y: 0 }, v1: 0, p2: { x: 0, y: 1 }, v2: 1, scale: 'linear' },
};
const project = (): Project => ({
  ...createProject(), image: { name: 'g.png', dataUrl: 'data:image/png;base64,AA' }, calibration: identity,
  series: [{ ...createSeries('A', '#c00'), id: 'A', parts: [{ ...lineOf({ x: 0, y: 0 }, { x: 10, y: 20 }, 2), id: 'L' }] }],
});

async function setup() {
  const r = renderApp(<AppShell />, 'tr');
  await act(() => r.store.getState().loadProject(project()));
  return r;
}

test('kart kapalıyken yok; düğme açar, x yazınca y görünür ve kılavuz çizgisi ayarlanır', async () => {
  const r = await setup();
  expect(screen.queryByTestId('readx-card')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: "X'te oku" }));
  fireEvent.change(screen.getByLabelText('x değeri'), { target: { value: '5' } });
  expect(screen.getByTestId('readx-y')).toHaveTextContent('10');
  expect(r.store.getState().guideX).toBe(5);
  fireEvent.change(screen.getByLabelText('x değeri'), { target: { value: '50' } });
  expect(screen.getByTestId('readx-y')).toHaveTextContent('eğri yok');
});

test('kapatınca kılavuz çizgisi kalkar; çoklu değer tek x olarak sayılmaz', async () => {
  const r = await setup();
  fireEvent.click(screen.getByRole('button', { name: "X'te oku" }));
  fireEvent.change(screen.getByLabelText('x değeri'), { target: { value: '1 2' } });
  expect(r.store.getState().guideX).toBeNull();
  fireEvent.change(screen.getByLabelText('x değeri'), { target: { value: '3' } });
  expect(r.store.getState().guideX).toBe(3);
  fireEvent.click(screen.getByRole('button', { name: 'Kapat' }));
  expect(r.store.getState().guideX).toBeNull();
  expect(screen.queryByTestId('readx-card')).toBeNull();
});
