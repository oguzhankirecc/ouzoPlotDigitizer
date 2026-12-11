import { createProject, createSeries, lineOf, pointsOf, splineOf } from './model';
import { parseProject, ProjectFileError, serializeProject } from './projectFile';
import type { Project } from './types';

const sample: Project = {
  ...createProject(),
  image: { name: 'fig3.png', dataUrl: 'data:image/png;base64,AAAA' },
  calibration: {
    x: { p1: { x: 10, y: 400 }, v1: 0, p2: { x: 410, y: 400 }, v2: 400, scale: 'linear' },
    y: { p1: { x: 10, y: 400 }, v1: 1, p2: { x: 10, y: 20 }, v2: 1000, scale: 'log' },
  },
  series: [
    { ...createSeries('Numune A', '#e8590c'), parts: [{ ...lineOf({ x: 0, y: 0 }, { x: 10, y: 0 }), id: 'L' }, { ...splineOf([{ x: 10, y: 0 }, { x: 20, y: 5 }, { x: 30, y: 0 }], 12), id: 'S' }], joints: [{ a: ['L', 'end'], b: ['S', 'start'], kind: 'tangent' }] },
    { ...createSeries('Numune B', '#16a34a'), order: 'path', parts: [{ ...lineOf({ x: 1, y: 1 }, { x: 2, y: 2 }, 2), id: 'D', detached: [{ x: 1, y: 1.5 }, { x: 2, y: 2 }] }, { ...pointsOf([{ x: 5, y: 5 }]), id: 'P' }] },
  ],
  export: { decimal: ',', digits: 4, layout: 'long' },
};

test('gidiş-dönüş', () => {
  expect(parseProject(serializeProject(sample))).toEqual(sample);
});

test('dosya biçim ve sürüm alanlarını taşır', () => {
  expect(JSON.parse(serializeProject(sample))).toMatchObject({ format: 'ouzoplot', version: 1 });
});

test('geçersiz JSON', () => {
  expect(() => parseProject('{')).toThrow(ProjectFileError);
});

test('başka biçim', () => {
  expect(() => parseProject('{"format":"wpd"}')).toThrow(/ouzoplot/);
});

test('daha yeni sürüm', () => {
  expect(() => parseProject(JSON.stringify({ format: 'ouzoplot', version: 2 }))).toThrow(/version/i);
});

test('eksik alanlar → ProjectFileError', () => {
  expect(() => parseProject('{"format":"ouzoplot","version":1}')).toThrow(ProjectFileError);
});

test('bilinmeyen parça tipi → ProjectFileError', () => {
  const bad = JSON.parse(serializeProject(sample));
  bad.series[0].parts[0].type = 'bezier';
  expect(() => parseProject(JSON.stringify(bad))).toThrow(ProjectFileError);
});

describe('iç tutarlılık', () => {
  const mutate = (fn: (o: any) => void) => { const o = JSON.parse(serializeProject(sample)); fn(o); return JSON.stringify(o); };
  test('n < 2', () => { expect(() => parseProject(mutate(o => { o.series[0].parts[0].n = 0; }))).toThrow(ProjectFileError); });
  test('olmayan parçaya eklem', () => { expect(() => parseProject(mutate(o => { o.series[0].joints[0].a[0] = 'ghost'; }))).toThrow(ProjectFileError); });
  test('nokta parçasına eklem', () => {
    expect(() => parseProject(mutate(o => { o.series[1].joints = [{ a: ['D', 'end'], b: ['P', 'start'], kind: 'corner' }]; }))).toThrow(ProjectFileError);
  });
  test('bir uçta iki eklem', () => {
    expect(() => parseProject(mutate(o => { o.series[0].joints.push({ a: ['L', 'end'], b: ['S', 'end'], kind: 'corner' }); }))).toThrow(ProjectFileError);
  });
  test('tekrarlanan parça kimliği', () => { expect(() => parseProject(mutate(o => { o.series[0].parts[1].id = 'L'; }))).toThrow(ProjectFileError); });
  test('doğru + doğru teğet eklem', () => {
    expect(() => parseProject(mutate(o => { o.series[0].parts[1] = { id: 'S', type: 'line', ends: [{ x: 10, y: 0 }, { x: 20, y: 0 }], n: 2, detached: null }; }))).toThrow(ProjectFileError);
  });
  test('basamak aralık dışı', () => { expect(() => parseProject(mutate(o => { o.export.digits = 500; }))).toThrow(ProjectFileError); });
  test('boş spline', () => { expect(() => parseProject(mutate(o => { o.series[0].parts[1].controls = []; o.series[0].joints = []; }))).toThrow(ProjectFileError); });
});

describe('detect alanı', () => {
  const withDetect = (detect: unknown) => {
    const raw = JSON.parse(serializeProject(sample));
    raw.series[0].detect = detect;
    return JSON.stringify(raw);
  };
  test('detect\'siz eski dosya ve detect\'li dosya geçer', () => {
    expect(parseProject(serializeProject(sample)).series[0].detect).toBeUndefined();
    const p = { ...sample, series: [{ ...sample.series[0], detect: { color: '#d6336c', tolerance: 30 } }, sample.series[1]] };
    expect(parseProject(serializeProject(p))).toEqual(p);
    const areas = [{ type: 'rect' as const, x: 1, y: 2, width: 3, height: 4 }, { type: 'brush' as const, radius: 4, points: [{ x: 5, y: 6 }, { x: 7, y: 8 }] }];
    const full = { color: '#d6336c', tolerance: 30, areas, mode: 'markers' as const, n: 50, parts: ['a'] };
    const q = { ...sample, series: [{ ...sample.series[0], detect: full }, sample.series[1]] };
    expect(parseProject(serializeProject(q))).toEqual(q);
  });
  test('eski dosyadaki tek "area" bir dikdörtgen alana çevrilir; null alan yok sayılır', () => {
    const old = (area: unknown) => {
      const raw = JSON.parse(serializeProject(sample));
      raw.series[0].detect = { color: '#d6336c', tolerance: 30, area };
      return parseProject(JSON.stringify(raw)).series[0].detect;
    };
    expect(old({ x: 1, y: 2, width: 3, height: 4 })).toEqual({ color: '#d6336c', tolerance: 30, areas: [{ type: 'rect', x: 1, y: 2, width: 3, height: 4 }] });
    expect(old(null)).toEqual({ color: '#d6336c', tolerance: 30 });
  });
  test.each([
    [{ color: 'red', tolerance: 20 }],
    [{ color: '#000000', tolerance: 200 }],
    [{ color: '#000000', tolerance: 2.5 }],
    [{ color: '#000000' }],
    ['#000000'],
    [{ color: '#000000', tolerance: 20, area: { x: 0, y: 0, width: -1, height: 5 } }],
    [{ color: '#000000', tolerance: 20, mode: 'blob' }],
    [{ color: '#000000', tolerance: 20, areas: [{ type: 'brush', radius: 0, points: [{ x: 1, y: 1 }] }] }],
    [{ color: '#000000', tolerance: 20, areas: [{ type: 'circle' }] }],
    [{ color: '#000000', tolerance: 20, n: 0 }],
    [{ color: '#000000', tolerance: 20, parts: 'P1' }],
  ])('geçersiz detect %j reddedilir', d => {
    expect(() => parseProject(withDetect(d))).toThrow(ProjectFileError);
  });
});
