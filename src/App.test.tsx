import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { initI18n } from './i18n';
import App from './App';

test('Türkçe açılır ve İngilizceye geçer', async () => {
  const i18n = initI18n('tr');
  render(<I18nextProvider i18n={i18n}><App /></I18nextProvider>);
  expect(screen.getByRole('heading', { name: 'ouzoPlotDigitizer' })).toBeInTheDocument();
  expect(screen.getByText('Grafikten veriye')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'English' }));
  expect(screen.getByText('From plot to data')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Türkçe' })).toBeInTheDocument();
  expect(localStorage.getItem('ouzo.lang')).toBe('en');
});
