import {
  addPart, addSeries, deletePart, joinEnds, movePoints, reversePart, sameCalibration, setCalibration,
  setDetached, setJointKind, setN, setOrder, setPointPosition, splitJoint,
} from './commands';
import { CalibrationError } from './calibration';
import { JointError } from './joints';
import { createProject, createSeries, findPart, lineOf, partSamples, pointsOf, splineOf } from './model';
import type { Calibration, LinePart, Project, SplinePart } from './types';

const base: Project = {
  ...createProject(), series: [{
    ...createSeries('A', '#000'), id: 'A',
    parts: [{ ...lineOf({ x: 0, y: 0 }, { x: 10, y: 0 }), id: 'L' },                 // n = 10
            { ...splineOf([{ x: 10, y: 0 }, { x: 20, y: 10 }, { x: 30, y: 0 }]), id: 'S' }],
    joints: [{ a: ['L', 'end'], b: ['S', 'start'], kind: 'corner' }],
  }],
};
const A = (p: Project) => p.series[0];

test('eklemli uç taşınınca iki parça birlikte hareket eder', () => {
  const p = movePoints(base, [{ seriesId: 'A', partId: 'L', kind: 'end', index: 1 }], { x: 0, y: 2 });
  expect(findPart(A(p), 'L')).toMatchObject({ ends: [{ x: 0, y: 0 }, { x: 10, y: 2 }] });
  expect((findPart(A(p), 'S') as SplinePart).controls[0]).toEqual({ x: 10, y: 2 });
});

test('eklemin iki ucu da seçiliyse bir kez taşınır', () => {
  const p = movePoints(base, [
    { seriesId: 'A', partId: 'L', kind: 'end', index: 1 },
    { seriesId: 'A', partId: 'S', kind: 'control', index: 0 }], { x: 1, y: 0 });
  expect((findPart(A(p), 'S') as SplinePart).controls[0]).toEqual({ x: 11, y: 0 });
  expect((findPart(A(p), 'L') as LinePart).ends[1]).toEqual({ x: 11, y: 0 });
});

test('girdi projesi değişmez (immutable)', () => {
  const before = JSON.stringify(base);
  movePoints(base, [{ seriesId: 'A', partId: 'S', kind: 'control', index: 1 }], { x: 3, y: 3 });
  expect(JSON.stringify(base)).toBe(before);
});

test('kilitli seri değişmez', () => {
  const locked = { ...base, series: [{ ...A(base), locked: true }] };
  expect(movePoints(locked, [{ seriesId: 'A', partId: 'L', kind: 'end', index: 0 }], { x: 5, y: 5 })).toBe(locked);
  expect(setN(locked, 'A', 'L', 5)).toBe(locked);
});

test('setPointPosition eklemi de taşır', () => {
  const p = setPointPosition(base, { seriesId: 'A', partId: 'S', kind: 'control', index: 0 }, { x: 9, y: 9 });
  expect((findPart(A(p), 'L') as LinePart).ends[1]).toEqual({ x: 9, y: 9 });
});

test('setN geçersiz → RangeError', () => {
  expect(() => setN(base, 'A', 'L', 1)).toThrow(RangeError);
  expect(() => setN(base, 'A', 'L', 3.5)).toThrow(RangeError);
});

test('bağımsız yap / geri kapat', () => {
  const on = setDetached(base, 'A', 'L', true);
  expect(findPart(A(on), 'L')).toMatchObject({ detached: partSamples(A(base), 'L') });
  expect(findPart(A(setDetached(on, 'A', 'L', false)), 'L')).toMatchObject({ detached: null });
});

test('bağımsız noktalar tek tek taşınır', () => {
  const on = setDetached(base, 'A', 'L', true);
  const p = movePoints(on, [{ seriesId: 'A', partId: 'L', kind: 'detached', index: 2 }], { x: 0, y: 1 });
  const d = (findPart(A(p), 'L') as LinePart).detached!;
  expect(d[2].y).toBe(1); expect(d[1].y).toBe(0);
});

test('reversePart eklem uç adlarını çevirir', () => {
  const p = reversePart(base, 'A', 'S');
  expect(A(p).joints[0].b).toEqual(['S', 'end']);
  expect((findPart(A(p), 'S') as SplinePart).controls[0]).toEqual({ x: 30, y: 0 });
});

test('joinEnds b ucunu a ucuna taşır; doğru+doğru teğet JointError', () => {
  const two: Project = { ...createProject(), series: [{
    ...createSeries('B', '#000'), id: 'B',
    parts: [{ ...lineOf({ x: 0, y: 0 }, { x: 10, y: 0 }), id: 'L1' }, { ...lineOf({ x: 11, y: 1 }, { x: 20, y: 5 }), id: 'L2' }],
  }] };
  const p = joinEnds(two, 'B', ['L1', 'end'], ['L2', 'start'], 'corner');
  expect((findPart(p.series[0], 'L2') as LinePart).ends[0]).toEqual({ x: 10, y: 0 });
  expect(p.series[0].joints).toHaveLength(1);
  expect(() => joinEnds(two, 'B', ['L1', 'end'], ['L2', 'start'], 'tangent')).toThrow(JointError);
});

test('splitJoint ve setJointKind', () => {
  expect(A(splitJoint(base, 'A', 0)).joints).toHaveLength(0);
  expect(A(setJointKind(base, 'A', 0, 'tangent')).joints[0].kind).toBe('tangent');
});

test('deletePart eklemlerini de siler', () => {
  const p = deletePart(base, 'A', 'S');
  expect(A(p).parts.map(x => x.id)).toEqual(['L']);
  expect(A(p).joints).toHaveLength(0);
});

test('addSeries, addPart, setOrder', () => {
  const s = { ...createSeries('C', '#f00'), id: 'C' };
  let p = addSeries(base, s);
  p = addPart(p, 'C', { ...pointsOf([{ x: 1, y: 2 }]), id: 'P' });
  p = setOrder(p, 'C', 'path');
  expect(p.series[1]).toMatchObject({ id: 'C', order: 'path', parts: [{ id: 'P' }] });
});

test('bağımsız parçanın eklemi kilitli: eklem ucu taşınmaz, tipi değişmez', () => {
  const det = setDetached(base, 'A', 'S', true);
  const p = movePoints(det, [{ seriesId: 'A', partId: 'L', kind: 'end', index: 1 }], { x: 0, y: 5 });
  expect((findPart(A(p), 'L') as LinePart).ends[1]).toEqual({ x: 10, y: 0 });
  expect((findPart(A(p), 'S') as SplinePart).controls[0]).toEqual({ x: 10, y: 0 });
  expect(() => setJointKind(det, 'A', 0, 'tangent')).toThrow(JointError);
});

test('kilitli eklem dışındaki noktalar yine taşınır', () => {
  const det = setDetached(base, 'A', 'S', true);
  const p = movePoints(det, [{ seriesId: 'A', partId: 'L', kind: 'end', index: 0 }], { x: 0, y: 5 });
  expect((findPart(A(p), 'L') as LinePart).ends[0]).toEqual({ x: 0, y: 5 });
});

test('sıfır kaydırma ve aynı konuma yerleştirme projeyi değiştirmez', () => {
  const ref = { seriesId: 'A', partId: 'L', kind: 'end' as const, index: 0 as const };
  expect(movePoints(base, [ref], { x: 0, y: 0 })).toBe(base);
  expect(setPointPosition(base, ref, { x: 0, y: 0 })).toBe(base);
});

const cal: Calibration = {
  x: { p1: { x: 0, y: 100 }, v1: 0, p2: { x: 100, y: 100 }, v2: 10, scale: 'linear' },
  y: { p1: { x: 0, y: 100 }, v1: 0, p2: { x: 0, y: 0 }, v2: 5, scale: 'linear' },
};

test('setCalibration yazar, null siler, aynısında aynı projeyi döndürür', () => {
  const p = setCalibration(base, cal);
  expect(p.calibration).toEqual(cal);
  expect(setCalibration(p, structuredClone(cal))).toBe(p);
  expect(setCalibration(p, null).calibration).toBeNull();
  expect(setCalibration(base, null)).toBe(base);
});

test('setCalibration geçersizde hata atar', () => {
  expect(() => setCalibration(base, { ...cal, x: { ...cal.x, v2: 0 } })).toThrow(CalibrationError);
  expect(base.calibration).toBeNull();
});

test('sameCalibration', () => {
  expect(sameCalibration(null, null)).toBe(true);
  expect(sameCalibration(cal, null)).toBe(false);
  expect(sameCalibration(cal, { ...cal, y: { ...cal.y, scale: 'log' } })).toBe(false);
  expect(sameCalibration(cal, structuredClone(cal))).toBe(true);
});
