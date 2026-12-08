import { canJoin, endTangents } from './joints';
import { createSeries, lineOf, pointsOf, splineOf } from './model';
import type { Joint, Part, Series } from './types';

const L = { ...lineOf({ x: 0, y: 0 }, { x: 10, y: 0 }), id: 'L' };
const S = { ...splineOf([{ x: 10, y: 0 }, { x: 20, y: 10 }, { x: 30, y: 0 }]), id: 'S' };
const S2 = { ...splineOf([{ x: 30, y: 0 }, { x: 40, y: 10 }, { x: 50, y: 0 }]), id: 'S2' };
const L2 = { ...lineOf({ x: 10, y: 0 }, { x: 10, y: 10 }), id: 'L2' };
const ser = (parts: Part[], joints: Joint[] = []): Series => ({ ...createSeries('A', '#000'), parts, joints });

test('doğru + spline teğet: spline doğrunun yönüne uyar', () => {
  const s = ser([L, S], [{ a: ['L', 'end'], b: ['S', 'start'], kind: 'tangent' }]);
  const t = endTangents(s, 'S').startTangent!;
  expect(t.x).toBeCloseTo(1, 9); expect(t.y).toBeCloseTo(0, 9);
});

test('spline + doğru teğet, doğru spline\'ın sonunda ve ters yönde', () => {
  const back = { ...lineOf({ x: 40, y: 0 }, { x: 30, y: 0 }), id: 'B' }; // its 'end' touches S's end
  const s = ser([S, back], [{ a: ['S', 'end'], b: ['B', 'end'], kind: 'tangent' }]);
  const t = endTangents(s, 'S').endTangent!;
  expect(t.x).toBeCloseTo(1, 9); expect(t.y).toBeCloseTo(0, 9);
});

test('spline + spline teğet: ortak ortalama teğet', () => {
  const s = ser([S, S2], [{ a: ['S', 'end'], b: ['S2', 'start'], kind: 'tangent' }]);
  const a = endTangents(s, 'S').endTangent!, b = endTangents(s, 'S2').startTangent!;
  expect(a.x).toBeCloseTo(b.x, 9); expect(a.y).toBeCloseTo(b.y, 9);
  expect(a.x).toBeCloseTo(1, 9); // (1,-1)/√2 ile (1,1)/√2 ortalaması
});

test('sivri eklem teğet zorlamaz', () => {
  const s = ser([L, S], [{ a: ['L', 'end'], b: ['S', 'start'], kind: 'corner' }]);
  expect(endTangents(s, 'S')).toEqual({});
});

test('doğru + doğru teğet yasak, sivri serbest', () => {
  const s = ser([L, L2]);
  expect(canJoin(s, ['L', 'end'], ['L2', 'start'], 'tangent')).toBe(false);
  expect(canJoin(s, ['L', 'end'], ['L2', 'start'], 'corner')).toBe(true);
});

test('dolu uca ikinci eklem, nokta parçası ve bağımsız parça yasak', () => {
  const P = { ...pointsOf([{ x: 1, y: 1 }]), id: 'P' };
  const D = { ...lineOf({ x: 0, y: 0 }, { x: 1, y: 1 }), id: 'D', detached: [{ x: 0, y: 0 }, { x: 1, y: 1 }] };
  const s = ser([L, S, L2, P, D], [{ a: ['L', 'end'], b: ['S', 'start'], kind: 'corner' }]);
  expect(canJoin(s, ['L', 'end'], ['L2', 'start'], 'corner')).toBe(false);
  expect(canJoin(s, ['P', 'start'], ['L2', 'start'], 'corner')).toBe(false);
  expect(canJoin(s, ['D', 'end'], ['L2', 'end'], 'corner')).toBe(false);
});

test('parça kendisine eklenemez', () => {
  expect(canJoin(ser([S]), ['S', 'start'], ['S', 'end'], 'corner')).toBe(false);
});
