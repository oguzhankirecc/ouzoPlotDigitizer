import { findJoinTarget } from './joinTarget';
import { createProject, createSeries, lineOf, pointsOf, splineOf } from './model';
import type { PointRef, Project } from './types';

const mk = (over: Partial<Project['series'][0]> = {}): Project => ({
  ...createProject(), series: [{
    ...createSeries('A', '#000'), id: 'A',
    parts: [
      { ...lineOf({ x: 0, y: 0 }, { x: 100, y: 0 }), id: 'L1' },
      { ...lineOf({ x: 105, y: 0 }, { x: 200, y: 50 }), id: 'L2' },
      { ...splineOf([{ x: 0, y: 100 }, { x: 50, y: 120 }, { x: 100, y: 100 }]), id: 'S' },
      { ...pointsOf([{ x: 100, y: 0 }]), id: 'P' },
    ],
    ...over,
  }],
});
const end = (partId: string, index: 0 | 1): PointRef => ({ seriesId: 'A', partId, kind: 'end', index });

test('yakın eklemsiz uç hedef olur; sürüklenen uç taşınan taraftır', () => {
  expect(findJoinTarget(mk(), end('L2', 0), 8)).toEqual({ target: ['L1', 'end'], moving: ['L2', 'start'] });
});

test('tolerans dışında null', () => {
  expect(findJoinTarget(mk(), end('L2', 0), 4)).toBeNull();
});

test('aynı parçanın öbür ucu veya ara kontrol veya nokta parçası null', () => {
  const p = mk();
  p.series[0].parts[0] = { ...lineOf({ x: 0, y: 0 }, { x: 3, y: 0 }), id: 'L1' };
  expect(findJoinTarget(p, end('L1', 0), 8)).toBeNull();
  expect(findJoinTarget(mk(), { seriesId: 'A', partId: 'S', kind: 'control', index: 1 }, 1000)).toBeNull();
  expect(findJoinTarget(mk(), { seriesId: 'A', partId: 'P', kind: 'point', index: 0 }, 8)).toBeNull();
});

test('eklemli uç veya eklemli hedef veya bağımsız parça null', () => {
  const joined = mk({ joints: [{ a: ['L1', 'end'], b: ['S', 'end'], kind: 'corner' }] });
  expect(findJoinTarget(joined, end('L2', 0), 8)).toBeNull();
  expect(findJoinTarget(joined, end('L1', 1), 8)).toBeNull();
  const det = mk();
  (det.series[0].parts[0] as { detached: unknown }).detached = [{ x: 0, y: 0 }];
  expect(findJoinTarget(det, end('L2', 0), 8)).toBeNull();
});
