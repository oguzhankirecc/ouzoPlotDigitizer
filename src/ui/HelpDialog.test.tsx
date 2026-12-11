import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { createProject, createSeries } from '../core/model';
import { serializeProject } from '../core/projectFile';
import { renderApp } from '../test/renderApp';
import { AppShell } from './AppShell';

afterEach(() => { vi.unstubAllGlobals(); });

test('Yardım düğmesi pencereyi açar: adımlar, kısayollar, sürüm; Esc kapatır', () => {
  renderApp(<AppShell />, 'tr');
  fireEvent.click(screen.getByRole('button', { name: 'Yardım' }));
  const dlg = screen.getByRole('dialog', { name: 'Yardım' });
  expect(dlg).toHaveTextContent('Dört adımda veri');
  expect(dlg).toHaveTextContent('Kalibre et (C)');
  expect(dlg).toHaveTextContent('Snap aç/kapa');
  expect(dlg).toHaveTextContent('Sürüm 1.2.0');
  expect(screen.getByRole('link', { name: 'Kullanım kılavuzu' })).toHaveAttribute('href', expect.stringContaining('kullanim-kilavuzu.md'));
  expect(screen.getByRole('link', { name: 'Kaynak kodu (AGPL-3.0)' })).toHaveAttribute('href', 'https://github.com/oguzhankirecc/ouzoPlotDigitizer');
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('? kısayolu açar; açıkken araç kısayolları çalışmaz; Kapat', async () => {
  const r = renderApp(<AppShell />, 'en');
  await act(() => r.store.getState().loadImage({ name: 'a.png', dataUrl: 'data:,' }));
  const tool = r.store.getState().tool;
  fireEvent.keyDown(document.body, { key: '?', shiftKey: true });
  expect(screen.getByRole('dialog', { name: 'Help' })).toHaveTextContent('Version 1.2.0');
  fireEvent.keyDown(document.body, { key: 'l' });
  expect(r.store.getState().tool).toBe(tool);
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('Örnek projeyi aç: proje yüklenir', async () => {
  const project = { ...createProject(), image: { name: 'ornek.png', dataUrl: 'data:,' }, series: [createSeries('Ölçüm', '#e8590c')] };
  const fetchMock = vi.fn(async () => new Response(serializeProject(project)));
  vi.stubGlobal('fetch', fetchMock);
  const r = renderApp(<AppShell />, 'tr');
  fireEvent.click(screen.getByRole('button', { name: 'Örnek projeyi aç' }));
  await waitFor(() => expect(r.store.getState().decoded).not.toBeNull());
  expect(fetchMock).toHaveBeenCalledWith('/examples/ornek.ouzoplot.json');
  expect(r.store.getState().history.present.series[0].name).toBe('Ölçüm');
});

test('örnek yüklenemezse hata', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })));
  renderApp(<AppShell />, 'tr');
  fireEvent.click(screen.getByRole('button', { name: 'Örnek projeyi aç' }));
  expect(await screen.findByText('Örnek proje yüklenemedi.')).toBeInTheDocument();
});
