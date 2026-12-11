import { createProject, createSeries, lineOf, pointsOf, splineOf } from '../core/model';
import type { Project, Series } from '../core/types';
import { BODY_HIT, hitTest, VERTEX_HIT, verticesInBox } from './hitTest';

const v = { scale: 1, offsetX: 0, offsetY: 0 };
const ser = (id: string, extra: Partial<Series> = {}): Series => ({ ...createSeries(id, '#000'), id, ...extra });
const proj = (...series: Series[]): Project => ({ ...createProject(), series });
const A = ser('A', { parts: [{ ...lineOf({ x: 0, y: 0 }, { x: 100, y: 0 }), id: 'L' }] });

test('sabitler', () => {
  expect([VERTEX_HIT, BODY_HIT]).toEqual([8, 6]);
});

test('uç noktası 8 px içinde tepe noktası; gövde 6 px', () => {
  const p = proj(A);
  expect(hitTest(p, v, { x: 106, y: 3 })).toEqual({ kind: 'vertex', ref: { seriesId: 'A', partId: 'L', kind: 'end', index: 1 } });
  expect(hitTest(p, v, { x: 50, y: 5 })).toEqual({ kind: 'part', key: { seriesId: 'A', partId: 'L' } });
  expect(hitTest(p, v, { x: 50, y: 7 })).toBeNull();
});

test('ölçü ekran pikseliyle', () => {
  const z = { scale: 4, offsetX: 10, offsetY: 10 };        // görsel (50,0) → ekran (210,10)
  expect(hitTest(proj(A), z, { x: 210, y: 15 })).toEqual({ kind: 'part', key: { seriesId: 'A', partId: 'L' } });
  expect(hitTest(proj(A), z, { x: 210, y: 17 })).toBeNull();
});

test('üst üste iki seride sonraki kazanır', () => {
  const B = ser('B', { parts: [{ ...lineOf({ x: 0, y: 0 }, { x: 100, y: 0 }), id: 'M' }] });
  expect(hitTest(proj(A, B), v, { x: 50, y: 0 })).toEqual({ kind: 'part', key: { seriesId: 'B', partId: 'M' } });
  expect(hitTest(proj(A, B), v, { x: 0, y: 0 })).toMatchObject({ kind: 'vertex', ref: { seriesId: 'B' } });
});

test('gizli ve kilitli seri yok sayılır', () => {
  expect(hitTest(proj({ ...A, visible: false }), v, { x: 50, y: 0 })).toBeNull();
  expect(hitTest(proj({ ...A, locked: true }), v, { x: 0, y: 0 })).toBeNull();
});

test('eğri gövdesi; nokta parçasının gövdesi yok', () => {
  const S = ser('S', { parts: [
    { ...splineOf([{ x: 0, y: 100 }, { x: 50, y: 150 }, { x: 100, y: 100 }]), id: 'C' },
    { ...pointsOf([{ x: 300, y: 300 }, { x: 400, y: 300 }]), id: 'P' },
  ] });
  expect(hitTest(proj(S), v, { x: 50, y: 148 })).toMatchObject({ kind: 'vertex' });
  expect(hitTest(proj(S), v, { x: 25, y: 133 })).toEqual({ kind: 'part', key: { seriesId: 'S', partId: 'C' } });
  expect(hitTest(proj(S), v, { x: 350, y: 300 })).toBeNull();
  expect(hitTest(proj(S), v, { x: 402, y: 301 })).toEqual({ kind: 'vertex', ref: { seriesId: 'S', partId: 'P', kind: 'point', index: 1 } });
});

test('kutu seçimi: içteki tepe noktaları, gizli/kilitli dışarıda, ters köşe aynı', () => {
  const B = ser('B', { locked: true, parts: [{ ...lineOf({ x: 10, y: 10 }, { x: 20, y: 10 }), id: 'M' }] });
  const C = ser('C', { visible: false, parts: [{ ...lineOf({ x: 10, y: 10 }, { x: 20, y: 10 }), id: 'N' }] });
  const p = proj(A, B, C);
  const inBox = verticesInBox(p, v, { x: -5, y: -5 }, { x: 50, y: 50 });
  expect(inBox).toEqual([{ seriesId: 'A', partId: 'L', kind: 'end', index: 0 }]);
  expect(verticesInBox(p, v, { x: 50, y: 50 }, { x: -5, y: -5 })).toEqual(inBox);
});

test('gizli parça tıklanmaz ve kutu seçimine girmez', () => {
  const H = ser('H', { parts: [{ ...lineOf({ x: 0, y: 0 }, { x: 100, y: 0 }), id: 'L', hidden: true }] });
  const p = proj(H);
  expect(hitTest(p, v, { x: 100, y: 0 })).toBeNull();
  expect(hitTest(p, v, { x: 50, y: 0 })).toBeNull();
  expect(verticesInBox(p, v, { x: -10, y: -10 }, { x: 110, y: 10 })).toEqual([]);
});
