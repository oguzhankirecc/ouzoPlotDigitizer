import { polylineLength, sampleByArcLength } from './sampling';

test('düz doğru, n=3', () => {
  expect(sampleByArcLength([{ x: 0, y: 0 }, { x: 10, y: 0 }], 3)).toEqual([{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 10, y: 0 }]);
});

test('L biçimi, köşeden geçer', () => {
  const s = sampleByArcLength([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }], 5);
  expect(s.map(p => [p.x, p.y])).toEqual([[0, 0], [5, 0], [10, 0], [10, 5], [10, 10]]);
});

test('n < 2 veya kesirli → RangeError', () => {
  expect(() => sampleByArcLength([{ x: 0, y: 0 }, { x: 1, y: 0 }], 1)).toThrow(RangeError);
  expect(() => sampleByArcLength([{ x: 0, y: 0 }, { x: 1, y: 0 }], 2.5)).toThrow(RangeError);
});

test('sıfır uzunluk', () => {
  expect(sampleByArcLength([{ x: 3, y: 4 }, { x: 3, y: 4 }], 3)).toEqual([{ x: 3, y: 4 }, { x: 3, y: 4 }, { x: 3, y: 4 }]);
});

test('polylineLength', () => {
  expect(polylineLength([{ x: 0, y: 0 }, { x: 3, y: 4 }, { x: 3, y: 10 }])).toBe(11);
});
