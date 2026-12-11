import { act, fireEvent, screen } from '@testing-library/react';
import { createProject, createSeries, pointsOf } from '../core/model';
import type { Project } from '../core/types';
import { renderApp } from '../test/renderApp';
import { AppShell } from './AppShell';

const project = (): Project => ({
  ...createProject(), image: { name: 'g.png', dataUrl: 'data:image/png;base64,AA' },
  series: [{ ...createSeries('A', '#c00'), id: 'A', parts: [{ ...pointsOf([{ x: 10, y: 10 }]), id: 'P' }] }],
});

test('ok tuşları: seçim yokken pasif; basış 1 px, ×10 ile 10 px kaydırır', async () => {
  const r = renderApp(<AppShell />, 'tr');
  await act(() => r.store.getState().loadProject(project()));
  act(() => r.store.getState().setNudgePad(true));
  expect(screen.getByRole('button', { name: 'Sağa' })).toBeDisabled();
  expect(screen.getByTestId('nudge-pad')).toHaveTextContent('Önce bir nokta seç');
  act(() => r.store.getState().select({ parts: [{ seriesId: 'A', partId: 'P' }], vertices: [] }, 'replace'));
  const at = () => (r.store.getState().history.present.series[0].parts[0] as { points: { x: number; y: number }[] }).points[0];
  const scale = r.store.getState().viewport.scale;
  fireEvent.click(screen.getByRole('button', { name: 'Sağa' }));
  expect(at().x).toBeCloseTo(10 + 1 / scale);
  fireEvent.click(screen.getByRole('button', { name: '×10' }));
  fireEvent.click(screen.getByRole('button', { name: 'Aşağı' }));
  expect(at().y).toBeCloseTo(10 + 10 / scale);
});

test('Ok tuşları düğmesi kapatır; ☰ paneli açar', async () => {
  const r = renderApp(<AppShell />, 'tr');
  await act(() => r.store.getState().loadProject(project()));
  act(() => r.store.getState().setNudgePad(true));
  fireEvent.click(screen.getByRole('button', { name: 'Ok tuşları' }));
  expect(r.store.getState().nudgePad).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Seri paneli' }));
  expect(r.store.getState().panelOpen).toBe(true);
});

test('kartları küçült / aç düğmesi', async () => {
  const r = renderApp(<AppShell />, 'tr');
  await act(() => r.store.getState().loadProject(project()));
  act(() => r.store.getState().setTool('calibrate'));
  fireEvent.click(screen.getAllByRole('button', { name: 'Kartları küçült' })[0]);
  expect(r.store.getState().sheetsCollapsed).toBe(true);
  expect(screen.getByTestId('canvas-area')).toHaveClass('sheets-collapsed');
  fireEvent.click(screen.getAllByRole('button', { name: 'Kartları aç' })[0]);
  expect(r.store.getState().sheetsCollapsed).toBe(false);
});
