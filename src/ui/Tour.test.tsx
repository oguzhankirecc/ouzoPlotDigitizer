import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { createProject, createSeries } from '../core/model';
import { serializeProject } from '../core/projectFile';
import tr from '../i18n/tr.json';
import en from '../i18n/en.json';
import { renderApp } from '../test/renderApp';
import { AppShell } from './AppShell';
import { TOUR_STEPS } from './tourSteps';

afterEach(() => { vi.unstubAllGlobals(); });

async function withImage(lang: 'tr' | 'en' = 'tr') {
  const r = renderApp(<AppShell />, lang);
  await act(() => r.store.getState().loadImage({ name: 'a.png', dataUrl: 'data:,' }));
  return r;
}

test('her adımın metni iki dilde var ve hedefi arayüzde bulunur', async () => {
  const { container } = await withImage();
  for (const s of TOUR_STEPS) {
    for (const d of [tr, en]) {
      const step = (d.tour.steps as Record<string, { title: string; text: string }>)[s.id];
      expect(step?.title, s.id).toBeTruthy();
      expect(step?.text, s.id).toBeTruthy();
    }
    if (s.target) expect(container.ownerDocument.querySelector(`[data-tour="${s.target}"]`), s.target).not.toBeNull();
  }
});

test('Yardım penceresinden başlar; İleri/Geri adımı ve aracı değiştirir, hedef vurgulanır; Bitir kapatır', async () => {
  const r = await withImage();
  fireEvent.click(screen.getByRole('button', { name: 'Yardım' }));
  fireEvent.click(screen.getByRole('button', { name: 'Eğitim turunu başlat' }));
  await waitFor(() => expect(screen.getByTestId('tour')).toBeInTheDocument());
  expect(screen.queryByRole('dialog', { name: 'Yardım' })).toBeNull();
  expect(screen.getByTestId('tour-progress')).toHaveTextContent(`1 / ${TOUR_STEPS.length}`);
  expect(screen.getByRole('button', { name: 'Geri' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'İleri' }));
  fireEvent.click(screen.getByRole('button', { name: 'İleri' }));
  expect(screen.getByRole('dialog', { name: 'Kalibrasyon (C)' })).toBeInTheDocument();
  expect(r.store.getState().tool).toBe('calibrate');
  expect(document.querySelector('[data-tour="calibrate"]')).toHaveClass('tour-target');
  fireEvent.click(screen.getByRole('button', { name: 'İleri' }));
  expect(r.store.getState().tool).toBe('select');
  expect(document.querySelector('[data-tour="calibrate"]')).not.toHaveClass('tour-target');
  fireEvent.click(screen.getByRole('button', { name: 'Geri' }));
  expect(r.store.getState().tool).toBe('calibrate');
  act(() => r.store.getState().setTourStep(TOUR_STEPS.length - 1));
  fireEvent.click(screen.getByRole('button', { name: 'Bitir' }));
  expect(screen.queryByTestId('tour')).toBeNull();
  expect(document.querySelector('.tour-target')).toBeNull();
});

test('kart içinde Esc turu kapatır; Turu kapat düğmesi de', async () => {
  const r = await withImage('en');
  act(() => r.store.getState().setTourStep(3));
  fireEvent.keyDown(screen.getByRole('button', { name: 'Next' }), { key: 'Escape' });
  expect(screen.queryByTestId('tour')).toBeNull();
  act(() => r.store.getState().setTourStep(0));
  fireEvent.click(screen.getByRole('button', { name: 'Close tutorial' }));
  expect(screen.queryByTestId('tour')).toBeNull();
});

test('görsel yokken boş ekrandan başlatınca önce örnek proje yüklenir', async () => {
  const project = { ...createProject(), image: { name: 'ornek.png', dataUrl: 'data:,' }, series: [createSeries('Ölçüm', '#e8590c')] };
  const fetchMock = vi.fn(async () => new Response(serializeProject(project)));
  vi.stubGlobal('fetch', fetchMock);
  const r = renderApp(<AppShell />, 'tr');
  fireEvent.click(screen.getByRole('button', { name: 'Eğitim turunu başlat' }));
  await waitFor(() => expect(screen.getByTestId('tour')).toBeInTheDocument());
  expect(fetchMock).toHaveBeenCalledWith('/examples/ornek.ouzoplot.json');
  expect(r.store.getState().decoded).not.toBeNull();
  expect(r.store.getState().history.present.series[0].name).toBe('Ölçüm');
});
