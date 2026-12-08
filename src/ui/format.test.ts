import { formatValue } from './format';

test('formatValue: 6 anlamlı basamak, -0 yok', () => {
  expect(formatValue(5)).toBe('5');
  expect(formatValue(1 / 3)).toBe('0.333333');
  expect(formatValue(31.62277660)).toBe('31.6228');
  expect(formatValue(-0)).toBe('0');
  expect(formatValue(123456789)).toBe('123457000');
  expect(formatValue(4.99999999997)).toBe('5');
});
