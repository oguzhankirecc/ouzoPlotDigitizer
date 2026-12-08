import { createProject, createSeries, lineOf, partSamples, splineOf } from './model';

test('createProject varsayılanları', () => {
  expect(createProject()).toEqual({ image: null, calibration: null, series: [], export: { decimal: '.', digits: 6, layout: 'wide' } });
});

test('createSeries varsayılanları', () => {
  const s = createSeries('A', '#123456');
  expect(s).toMatchObject({ name: 'A', color: '#123456', visible: true, locked: false, order: 'x', parts: [], joints: [] });
  expect(typeof s.id).toBe('string');
});

test('doğru örnekleri N uç noktaları sayar', () => {
  const s = { ...createSeries('A', '#000'), parts: [{ ...lineOf({ x: 0, y: 0 }, { x: 10, y: 0 }, 3), id: 'L' }] };
  expect(partSamples(s, 'L')).toEqual([{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 10, y: 0 }]);
});

test('spline örnekleri uçlardan başlar, N adet', () => {
  const s = { ...createSeries('A', '#000'), parts: [{ ...splineOf([{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 20, y: 0 }], 7), id: 'S' }] };
  const p = partSamples(s, 'S');
  expect(p).toHaveLength(7); expect(p[0]).toEqual({ x: 0, y: 0 }); expect(p[6]).toEqual({ x: 20, y: 0 });
});

test('bağımsız noktalar varsa onlar döner', () => {
  const det = [{ x: 1, y: 1 }, { x: 2, y: 3 }];
  const s = { ...createSeries('A', '#000'), parts: [{ ...lineOf({ x: 0, y: 0 }, { x: 10, y: 0 }), id: 'L', detached: det }] };
  expect(partSamples(s, 'L')).toBe(det);
});

test('varsayılan N: doğru 10, spline 20', () => {
  expect(lineOf({ x: 0, y: 0 }, { x: 1, y: 1 }).n).toBe(10);
  expect(splineOf([{ x: 0, y: 0 }, { x: 1, y: 1 }]).n).toBe(20);
});

test('kontrol noktası olmayan spline boş örnek verir', () => {
  const s = { ...createSeries('A', '#000'), parts: [{ ...splineOf([]), id: 'S' }] };
  expect(partSamples(s, 'S')).toEqual([]);
});
