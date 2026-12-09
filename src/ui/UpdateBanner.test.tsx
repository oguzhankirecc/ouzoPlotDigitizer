import { fireEvent, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { vi } from 'vitest';
import { initI18n } from '../i18n';
import { UpdateBanner } from './UpdateBanner';

const mount = (show: boolean) => {
  const onUpdate = vi.fn(), onDismiss = vi.fn();
  render(<I18nextProvider i18n={initI18n('tr')}><UpdateBanner show={show} onUpdate={onUpdate} onDismiss={onDismiss} /></I18nextProvider>);
  return { onUpdate, onDismiss };
};

test('yeni sürüm yoksa görünmez', () => {
  mount(false);
  expect(screen.queryByRole('status')).toBeNull();
});

test('yeni sürüm bandı: Yenile ve Sonra', () => {
  const m = mount(true);
  expect(screen.getByRole('status')).toHaveTextContent('Yeni sürüm hazır');
  fireEvent.click(screen.getByRole('button', { name: 'Yenile' }));
  expect(m.onUpdate).toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Sonra' }));
  expect(m.onDismiss).toHaveBeenCalled();
});
