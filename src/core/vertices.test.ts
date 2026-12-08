import { createProject, createSeries, lineOf, pointsOf, splineOf } from './model';
import type { Project } from './types';
import { refExists, sameRef, vertexPosition, vertexRefs } from './vertices';

const L = { ...lineOf({ x: 0, y: 0 }, { x: 10, y: 0 }), id: 'L' };
const S = { ...splineOf([{ x: 0, y: 0 }, { x: 5, y: 5 }, { x: 9, y: 0 }]), id: 'S' };
const P = { ...pointsOf([{ x: 1, y: 1 }, { x: 2, y: 2 }]), id: 'P' };
const D = { ...lineOf({ x: 0, y: 0 }, { x: 4, y: 0 }, 3), id: 'D', detached: [{ x: 0, y: 1 }, { x: 2, y: 1 }, { x: 4, y: 1 }] };
const proj: Project = { ...createProject(), series: [{ ...createSeries('A', '#000'), id: 'A', parts: [L, S, P, D] }] };

test('vertexRefs dört parça tipi', () => {
  expect(vertexRefs('A', L)).toEqual([
    { seriesId: 'A', partId: 'L', kind: 'end', index: 0 }, { seriesId: 'A', partId: 'L', kind: 'end', index: 1 },
  ]);
  expect(vertexRefs('A', S).map(r => [r.kind, r.index])).toEqual([['control', 0], ['control', 1], ['control', 2]]);
  expect(vertexRefs('A', P).map(r => [r.kind, r.index])).toEqual([['point', 0], ['point', 1]]);
  expect(vertexRefs('A', D).map(r => [r.kind, r.index])).toEqual([['end', 0], ['end', 1], ['detached', 0], ['detached', 1], ['detached', 2]]);
});

test('vertexPosition ve refExists', () => {
  expect(vertexPosition(proj, { seriesId: 'A', partId: 'S', kind: 'control', index: 1 })).toEqual({ x: 5, y: 5 });
  expect(vertexPosition(proj, { seriesId: 'A', partId: 'D', kind: 'detached', index: 2 })).toEqual({ x: 4, y: 1 });
  expect(vertexPosition(proj, { seriesId: 'A', partId: 'S', kind: 'control', index: 3 })).toBeNull();
  expect(vertexPosition(proj, { seriesId: 'A', partId: 'X', kind: 'end', index: 0 })).toBeNull();
  expect(vertexPosition(proj, { seriesId: 'B', partId: 'L', kind: 'end', index: 0 })).toBeNull();
  expect(vertexPosition(proj, { seriesId: 'A', partId: 'L', kind: 'control', index: 0 })).toBeNull();
  expect(refExists(proj, { seriesId: 'A', partId: 'P', kind: 'point', index: 1 })).toBe(true);
  expect(refExists(proj, { seriesId: 'A', partId: 'P', kind: 'point', index: 2 })).toBe(false);
});

test('sameRef', () => {
  expect(sameRef({ seriesId: 'A', partId: 'L', kind: 'end', index: 0 }, { seriesId: 'A', partId: 'L', kind: 'end', index: 0 })).toBe(true);
  expect(sameRef({ seriesId: 'A', partId: 'L', kind: 'end', index: 0 }, { seriesId: 'A', partId: 'L', kind: 'end', index: 1 })).toBe(false);
});
