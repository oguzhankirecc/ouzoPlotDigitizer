import { Pinch } from './pinch';

test('tek parmakta adım yok; iki parmakta merkez kayması ve ölçek oranı', () => {
  const p = new Pinch();
  p.down(1, { x: 0, y: 0 });
  expect(p.move(1, { x: 5, y: 5 })).toBeNull();
  p.down(2, { x: 100, y: 0 });
  p.move(1, { x: 0, y: 0 });
  // Fingers apart: 0..100 → 0..200 wide, centre 50 → 100.
  const s = p.move(2, { x: 200, y: 0 })!;
  expect(s.ratio).toBeCloseTo(2);
  expect(s.dx).toBeCloseTo(50);
  expect(s.center.x).toBeCloseTo(100);
});

test('parmak kalkınca sayaç düşer; bilinmeyen parmak yok sayılır', () => {
  const p = new Pinch();
  p.down(1, { x: 0, y: 0 }); p.down(2, { x: 10, y: 0 });
  expect(p.size).toBe(2);
  expect(p.move(9, { x: 1, y: 1 })).toBeNull();
  p.up(2);
  expect(p.size).toBe(1);
  p.clear();
  expect(p.size).toBe(0);
});
