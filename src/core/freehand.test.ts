import { controlCountFor, fitControls, strokeLength } from './freehand';
import type { Vec2 } from './types';

const line = (n: number): Vec2[] => Array.from({ length: n }, (_, i) => ({ x: i, y: 2 * i }));
const indexIn = (stroke: Vec2[], p: Vec2) => stroke.findIndex(q => q.x === p.x && q.y === p.y);

test('controlCountFor', () => {
  expect(controlCountFor(0)).toBe(40);
  expect(controlCountFor(100)).toBe(3);
  expect(controlCountFor(75)).toBe(12);
  expect(controlCountFor(-5)).toBe(40);
  expect(controlCountFor(500)).toBe(3);
  expect(controlCountFor(NaN)).toBe(12);
});

test('strokeLength', () => {
  expect(strokeLength([{ x: 0, y: 0 }, { x: 3, y: 4 }])).toBe(5);
  expect(strokeLength([])).toBe(0);
});

test('doğrusal iz count ne olursa olsun 2 nokta verir', () => {
  const s = line(50);
  expect(fitControls(s, 10)).toEqual([s[0], s[49]]);
});

test('L biçimli iz count 3 ile köşeyi seçer', () => {
  const s: Vec2[] = [];
  for (let i = 0; i <= 10; i++) s.push({ x: i, y: 0 });
  for (let i = 1; i <= 10; i++) s.push({ x: 10, y: i });
  expect(fitControls(s, 3)).toEqual([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]);
});

test('üst sınır aşılmaz; noktalar izin gerçek noktaları ve sıralı', () => {
  const s = Array.from({ length: 200 }, (_, i) => ({ x: i, y: Math.sin(i / 10) * 30 }));
  for (const count of [2, 5, 12, 40]) {
    const c = fitControls(s, count);
    expect(c.length).toBeLessThanOrEqual(count);
    expect(c[0]).toEqual(s[0]);
    expect(c[c.length - 1]).toEqual(s[199]);
    const idx = c.map(p => indexIn(s, p));
    expect(idx.every(i => i >= 0)).toBe(true);
    expect([...idx].sort((a, b) => a - b)).toEqual(idx);
  }
});

test('count izdeki nokta sayısından büyükse iz uzunluğuna sınırlanır', () => {
  const s: Vec2[] = [{ x: 0, y: 0 }, { x: 5, y: 9 }, { x: 10, y: 0 }];
  expect(fitControls(s, 40)).toEqual(s);
});

test('gürültülü doğru count 2 ile tam uçlar', () => {
  const s = line(100).map((p, i) => ({ x: p.x + (i % 2 ? 0.4 : -0.4), y: p.y }));
  const c = fitControls(s, 2);
  expect(c).toEqual([s[0], s[99]]);
});

test('ardışık yinelenenler atılır', () => {
  const s: Vec2[] = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 5, y: 5 }, { x: 5, y: 5 }, { x: 10, y: 0 }];
  expect(fitControls(s, 5)).toEqual([{ x: 0, y: 0 }, { x: 5, y: 5 }, { x: 10, y: 0 }]);
});

test('boş, tek nokta ve hep aynı nokta → []', () => {
  expect(fitControls([], 5)).toEqual([]);
  expect(fitControls([{ x: 1, y: 1 }], 5)).toEqual([]);
  expect(fitControls(Array(20).fill({ x: 3, y: 3 }), 5)).toEqual([]);
});

test('kapalı döngü: istenen sayıda, uçlar korunur, NaN yok', () => {
  const s = Array.from({ length: 101 }, (_, i) => ({ x: 50 * Math.cos((i / 100) * 2 * Math.PI), y: 50 * Math.sin((i / 100) * 2 * Math.PI) }));
  const c = fitControls(s, 8);
  expect(c).toHaveLength(8);
  expect(c[0]).toEqual(s[0]);
  expect(c[7]).toEqual(s[100]);
  expect(c.every(p => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true);
});

test('10 000 noktalı iz hızlı uydurulur', () => {
  const s = Array.from({ length: 10000 }, (_, i) => ({ x: i * 0.1, y: Math.sin(i / 50) * 100 }));
  const t0 = performance.now();
  const c = fitControls(s, 40);
  expect(performance.now() - t0).toBeLessThan(200);
  expect(c.length).toBeLessThanOrEqual(40);
  expect(c.length).toBeGreaterThan(10);
});
