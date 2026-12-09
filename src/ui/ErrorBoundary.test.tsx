import { fireEvent, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { vi } from 'vitest';
import { initI18n } from '../i18n';
import { ErrorBoundary } from './ErrorBoundary';

function Boom(): never { throw new Error('boom'); }

test('çocuk hata fırlatınca açıklama ve Yenile', () => {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  const onReload = vi.fn();
  render(<I18nextProvider i18n={initI18n('tr')}><ErrorBoundary onReload={onReload}><Boom /></ErrorBoundary></I18nextProvider>);
  expect(screen.getByRole('alert')).toHaveTextContent('Beklenmeyen bir hata oldu');
  expect(screen.getByRole('alert')).toHaveTextContent('otomatik kaydedildi');
  fireEvent.click(screen.getByRole('button', { name: 'Yenile' }));
  expect(onReload).toHaveBeenCalled();
  spy.mockRestore();
});

test('hata yoksa çocuklar görünür', () => {
  render(<I18nextProvider i18n={initI18n('tr')}><ErrorBoundary><p>tamam</p></ErrorBoundary></I18nextProvider>);
  expect(screen.getByText('tamam')).toBeInTheDocument();
});
