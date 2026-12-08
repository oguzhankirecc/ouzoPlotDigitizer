import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { renderApp } from './test/renderApp';

test('Türkçe açılır ve İngilizceye geçer', async () => {
  renderApp(<App />, 'tr');
  expect(screen.getByRole('heading', { name: 'ouzoPlotDigitizer' })).toBeInTheDocument();
  expect(screen.getByText('Grafikten veriye')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'English' }));
  expect(screen.getByText('From plot to data')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Türkçe' })).toBeInTheDocument();
  expect(localStorage.getItem('ouzo.lang')).toBe('en');
});
