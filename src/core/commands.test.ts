import {
  addPart, addSeries, appendPoint, deletePart, deleteSeries, deleteVertices, setSeriesLocked, setSeriesProps, joinEnds, movePoints, reversePart, sameCalibration, setCalibration,
  insertControl, replaceControls, replaceExtracted, setDetached, setSeriesDetect, setJointKind, setN, setOrder, setPointPosition, splitJoint,
} from './commands';
import { CalibrationError } from './calibration';
import { JointError } from './joints';
import { parseProject, serializeProject } from './projectFile';
import { createProject, createSeries, findPart, lineOf, partSamples, pointsOf, splineOf } from './model';
import type { Calibration, LinePart, PointRef, Project, SplinePart } from './types';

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

const locked = (p: Project): Project => ({ ...p, series: p.series.map(s => ({ ...s, locked: true })) });

test('setSeriesProps ad, renk, görünürlük; kilitliyken de çalışır', () => {
  const p = setSeriesProps(base, 'A', { name: 'B', color: '#123456', visible: false });
  expect(A(p)).toMatchObject({ name: 'B', color: '#123456', visible: false });
  expect(setSeriesProps(p, 'A', { name: 'B' })).toBe(p);
  expect(A(setSeriesProps(locked(base), 'A', { name: 'Z' })).name).toBe('Z');
});

test('setSeriesLocked ve deleteSeries', () => {
  const p = setSeriesLocked(base, 'A', true);
  expect(A(p).locked).toBe(true);
  expect(setSeriesLocked(p, 'A', true)).toBe(p);
  expect(A(setSeriesLocked(p, 'A', false)).locked).toBe(false);
  expect(deleteSeries(base, 'A').series).toEqual([]);
});

test('appendPoint nokta parçasına ekler; kilitliyken değişmez', () => {
  const p0 = addPart(base, 'A', { ...pointsOf([{ x: 1, y: 1 }]), id: 'P' });
  const p = appendPoint(p0, 'A', 'P', { x: 2, y: 3 });
  expect(findPart(A(p), 'P')).toMatchObject({ points: [{ x: 1, y: 1 }, { x: 2, y: 3 }] });
  expect(appendPoint(locked(p0), 'A', 'P', { x: 9, y: 9 })).toEqual(locked(p0));
});

const ref = (partId: string, kind: 'end' | 'control' | 'point' | 'detached', index: number) =>
  ({ seriesId: 'A', partId, kind, index }) as PointRef;

test('deleteVertices: nokta parçasından birden çok nokta; son nokta parçayı siler', () => {
  const p0 = addPart(base, 'A', { ...pointsOf([0, 1, 2, 3, 4].map(i => ({ x: i, y: i }))), id: 'P' });
  const p = deleteVertices(p0, [ref('P', 'point', 1), ref('P', 'point', 3)]);
  expect(findPart(A(p), 'P')).toMatchObject({ points: [{ x: 0, y: 0 }, { x: 2, y: 2 }, { x: 4, y: 4 }] });
  const one = addPart(base, 'A', { ...pointsOf([{ x: 1, y: 1 }]), id: 'Q' });
  expect(A(deleteVertices(one, [ref('Q', 'point', 0)])).parts.map(q => q.id)).toEqual(['L', 'S']);
});

test('deleteVertices: eğri kontrolü; 2 altına düşen eğri silinir', () => {
  const p = deleteVertices(base, [ref('S', 'control', 1)]);
  expect((findPart(A(p), 'S') as SplinePart).controls).toEqual([{ x: 10, y: 0 }, { x: 30, y: 0 }]);
  const gone = deleteVertices(p, [ref('S', 'control', 1)]);
  expect(A(gone).parts.map(q => q.id)).toEqual(['L']);
  expect(A(gone).joints).toEqual([]);
});

test('deleteVertices: eklemli uç kontrol silinince eklem kalkar ve proje geçerli kalır', () => {
  const p = deleteVertices(base, [ref('S', 'control', 0)]);
  expect(A(p).joints).toEqual([]);
  expect((findPart(A(p), 'S') as SplinePart).controls).toEqual([{ x: 20, y: 10 }, { x: 30, y: 0 }]);
  expect(() => parseProject(serializeProject(p))).not.toThrow();
});

test('deleteVertices: doğru ucu parçayı siler; kilitliyken değişmez', () => {
  expect(A(deleteVertices(base, [ref('L', 'end', 0)])).parts.map(q => q.id)).toEqual(['S']);
  expect(deleteVertices(locked(base), [ref('L', 'end', 0)])).toEqual(locked(base));
});

test('deleteVertices: bağımsız nokta diziden çıkar', () => {
  const p0 = setDetached(base, 'A', 'L', true);
  const p = deleteVertices(p0, [ref('L', 'detached', 0)]);
  expect((findPart(A(p), 'L') as LinePart).detached).toHaveLength(9);
});

describe('insertControl', () => {
  const pt = { x: 15, y: 4 };
  test('belirtilen aralığa ekler, uç kontroller ve eklemler kalır', () => {
    const p = insertControl(base, 'A', 'S', 0, pt);
    const s = findPart(A(p), 'S') as SplinePart;
    expect(s.controls).toHaveLength(4);
    expect(s.controls[1]).toEqual(pt);
    expect(s.controls[0]).toEqual({ x: 10, y: 0 });
    expect(A(p).joints).toEqual(A(base).joints);
    expect(parseProject(serializeProject(p)).series[0].parts).toHaveLength(2);
  });
  test('aralık dışı indeks RangeError', () => {
    expect(() => insertControl(base, 'A', 'S', -1, pt)).toThrow(RangeError);
    expect(() => insertControl(base, 'A', 'S', 2, pt)).toThrow(RangeError);
    expect(() => insertControl(base, 'A', 'L', 0, pt)).toThrow(RangeError);
  });
  test('komşuya eşit, sonlu olmayan veya kilitli seri → aynı referans', () => {
    expect(insertControl(base, 'A', 'S', 0, { x: 20, y: 10 })).toBe(base);
    expect(insertControl(base, 'A', 'S', 0, { x: NaN, y: 0 })).toBe(base);
    expect(insertControl(setSeriesLocked(base, 'A', true), 'A', 'S', 0, pt).series[0].parts).toHaveLength(2);
    const locked = setSeriesLocked(base, 'A', true);
    expect(insertControl(locked, 'A', 'S', 0, pt)).toBe(locked);
  });
});

describe('replaceControls', () => {
  const five = [0, 1, 2, 3, 4].map(i => ({ x: i * 5, y: i }));
  test('kontrolleri değiştirir; n ve eklemler kalır', () => {
    const p = replaceControls(base, 'A', 'S', five);
    const s = findPart(A(p), 'S') as SplinePart;
    expect(s.controls).toEqual(five);
    expect(s.n).toBe((findPart(A(base), 'S') as SplinePart).n);
    expect(A(p).joints).toEqual(A(base).joints);
  });
  test('geçersiz girdi RangeError', () => {
    expect(() => replaceControls(base, 'A', 'S', five.slice(0, 1))).toThrow(RangeError);
    expect(() => replaceControls(base, 'A', 'L', five)).toThrow(RangeError);
    expect(() => replaceControls(base, 'A', 'S', [...five, { x: NaN, y: 0 }])).toThrow(RangeError);
  });
  test('kilitli seri → aynı referans', () => {
    const locked = setSeriesLocked(base, 'A', true);
    expect(replaceControls(locked, 'A', 'S', five)).toBe(locked);
  });
});

describe('setSeriesDetect', () => {
  const d = { color: '#d6336c', tolerance: 30 };
  test('yazar; aynı değer aynı referans', () => {
    const p = setSeriesDetect(base, 'A', d);
    expect(A(p).detect).toEqual(d);
    expect(setSeriesDetect(p, 'A', { ...d })).toBe(p);
  });
  test('geçersiz değer RangeError', () => {
    expect(() => setSeriesDetect(base, 'A', { color: '#xyz', tolerance: 30 })).toThrow(RangeError);
    expect(() => setSeriesDetect(base, 'A', { color: '#000000', tolerance: 101 })).toThrow(RangeError);
    expect(() => setSeriesDetect(base, 'A', { color: '#000000', tolerance: 2.5 })).toThrow(RangeError);
  });
  test('kilitli seri → aynı referans', () => {
    const locked = setSeriesLocked(base, 'A', true);
    expect(setSeriesDetect(locked, 'A', d)).toBe(locked);
  });
});

describe('setSeriesDetect yama ve çıkarma ayarları', () => {
  const d = { color: '#d6336c', tolerance: 30 };
  test('renk değişince alan, mod ve N korunur', () => {
    const areas = [{ type: 'rect' as const, x: 1, y: 2, width: 30, height: 40 }, { type: 'brush' as const, radius: 5, points: [{ x: 3, y: 4 }] }];
    let p = setSeriesDetect(base, 'A', { ...d, areas, mode: 'raw', n: 15 });
    p = setSeriesDetect(p, 'A', { color: '#00FF00' });
    expect(A(p).detect).toEqual({ color: '#00ff00', tolerance: 30, areas, mode: 'raw', n: 15 });
    expect(setSeriesDetect(p, 'A', { mode: 'raw' })).toBe(p);
    expect(A(setSeriesDetect(p, 'A', { areas: [] })).detect?.areas).toBeUndefined();
  });
  test('renk/tolerans olmadan ilk yama ve geçersiz alanlar RangeError', () => {
    expect(() => setSeriesDetect(base, 'A', { mode: 'curve' })).toThrow(RangeError);
    const p = setSeriesDetect(base, 'A', d);
    for (const bad of [
      { area: { x: 0, y: 0, width: 0, height: 5 } }, { area: { x: NaN, y: 0, width: 5, height: 5 } },
      { mode: 'blob' as never }, { n: 1 }, { n: 1001 }, { n: 2.5 },
    ]) expect(() => setSeriesDetect(p, 'A', bad)).toThrow(RangeError);
  });
});

describe('replaceExtracted', () => {
  const withDetect = setSeriesDetect(base, 'A', { color: '#d6336c', tolerance: 30 });
  const auto = (id: string) => ({ ...pointsOf([{ x: 1, y: 1 }]), id });
  test('ilk çıkarma ekler; ikincisi öncekinin yerine geçer, elle çizilenler kalır', () => {
    const p1 = replaceExtracted(withDetect, 'A', [auto('X1'), auto('X2')]);
    expect(A(p1).parts.map(q => q.id)).toEqual(['L', 'S', 'X1', 'X2']);
    expect(A(p1).detect?.parts).toEqual(['X1', 'X2']);
    const p2 = replaceExtracted(p1, 'A', [auto('Y1')]);
    expect(A(p2).parts.map(q => q.id)).toEqual(['L', 'S', 'Y1']);
    expect(A(p2).detect?.parts).toEqual(['Y1']);
  });
  test('silinen eski parçaların eklemleri de gider', () => {
    const p = { ...withDetect, series: [{ ...A(withDetect), detect: { ...A(withDetect).detect!, parts: ['S'] } }] };
    const q = replaceExtracted(p, 'A', []);
    expect(A(q).parts.map(x => x.id)).toEqual(['L']);
    expect(A(q).joints).toEqual([]);
  });
  test('detect yoksa RangeError; kilitli → aynı referans; boş → boş aynı referans', () => {
    expect(() => replaceExtracted(base, 'A', [])).toThrow(RangeError);
    const locked = setSeriesLocked(withDetect, 'A', true);
    expect(replaceExtracted(locked, 'A', [auto('Z')])).toBe(locked);
    expect(replaceExtracted(withDetect, 'A', [])).toBe(withDetect);
  });
});
