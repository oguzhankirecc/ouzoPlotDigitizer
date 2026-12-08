import { LOUPE_SIZE, loupeScale, loupeSource } from './loupeMath';

test('loupeScale', () => {
  expect(loupeScale(0.2)).toBe(8);
  expect(loupeScale(10)).toBe(20);
});

test('loupeSource merkezlenir', () => {
  expect(loupeSource({ x: 100, y: 50 }, 10)).toEqual({ sx: 93, sy: 43, sw: 14, sh: 14 });
  expect(LOUPE_SIZE).toBe(140);
});
