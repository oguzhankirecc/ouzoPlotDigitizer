import { ExportError, exportFileName, exportText, formatTable, seriesDataPoints } from './export';
import { createProject, createSeries, lineOf, pointsOf } from './model';
import type { Calibration, Project, Series, SortOrder } from './types';

// Identity calibration: pixel = data.
const identity: Calibration = {
  x: { p1: { x: 0, y: 0 }, v1: 0, p2: { x: 1, y: 0 }, v2: 1, scale: 'linear' },
  y: { p1: { x: 0, y: 0 }, v1: 0, p2: { x: 0, y: 1 }, v2: 1, scale: 'linear' },
};

// A: L (0,0)-(10,0) n=3, B (10,0)-(20,10) n=3, L.end–B.start corner; array order [B, L].
function seriesA(order: SortOrder): Series {
  return {
    ...createSeries('A', '#000'), id: 'A', order,
    parts: [{ ...lineOf({ x: 10, y: 0 }, { x: 20, y: 10 }, 3), id: 'B' }, { ...lineOf({ x: 0, y: 0 }, { x: 10, y: 0 }, 3), id: 'L' }],
    joints: [{ a: ['L', 'end'], b: ['B', 'start'], kind: 'corner' }],
  };
}
const proj = (order: SortOrder): Project => ({ ...createProject(), calibration: identity, series: [seriesA(order)] });
const loopProj: Project = {
  ...createProject(), calibration: identity,
  series: [{ ...createSeries('A', '#000'), id: 'A', order: 'path', parts: [{ ...pointsOf([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }]), id: 'P' }] }],
};

test('x sırası, eklem bir kez', () => {
  expect(seriesDataPoints(proj('x'), 'A').map(p => [p.x, p.y])).toEqual([[0, 0], [5, 0], [10, 0], [15, 5], [20, 10]]);
});

test('path sırası zincirin eklemsiz ucundan başlar', () => {
  expect(seriesDataPoints(proj('path'), 'A').map(p => [p.x, p.y])).toEqual([[0, 0], [5, 0], [10, 0], [15, 5], [20, 10]]);
});

test('path sırası, ters bağlı parçayı çevirir', () => {
  // B drawn (20,10)->(10,0), first in the array, its start is a free end: the chain starts there
  // and L (joined end-to-end) is walked backwards.
  const s = seriesA('path');
  const rev: Series = { ...s, parts: [{ ...lineOf({ x: 20, y: 10 }, { x: 10, y: 0 }, 3), id: 'B' }, s.parts[1]], joints: [{ a: ['L', 'end'], b: ['B', 'end'], kind: 'corner' }] };
  expect(seriesDataPoints({ ...proj('path'), series: [rev] }, 'A').map(p => [p.x, p.y])).toEqual([[20, 10], [15, 5], [10, 0], [5, 0], [0, 0]]);
});

test("path sırası x'te geri dönen döngüyü korur", () => {
  expect(seriesDataPoints(loopProj, 'A').map(p => p.x)).toEqual([0, 10, 10, 0]);
});

test('geniş tablo, virgül ondalık, sekme', () => {
  expect(formatTable(proj('x'), { layout: 'wide', decimal: ',', digits: 1, delimiter: '\t' }))
    .toBe('A x\tA y\r\n0,0\t0,0\r\n5,0\t0,0\r\n10,0\t0,0\r\n15,0\t5,0\r\n20,0\t10,0');
});

test('uzun tablo', () => {
  const lines = formatTable(proj('x'), { layout: 'long', decimal: '.', digits: 0, delimiter: ',' }).split('\r\n');
  expect(lines[0]).toBe('series,x,y');
  expect(lines[1]).toBe('A,0,0');
  expect(lines).toHaveLength(6);
});

test('ondalık = ayırıcı → ExportError', () => {
  expect(() => formatTable(proj('x'), { layout: 'wide', decimal: ',', digits: 2, delimiter: ',' })).toThrow(ExportError);
});

test('kalibrasyon yok → ExportError', () => {
  expect(() => seriesDataPoints({ ...proj('x'), calibration: null }, 'A')).toThrow(ExportError);
});

test('farklı uzunlukta seriler boş hücreyle tamamlanır', () => {
  const p: Project = { ...proj('x'), series: [seriesA('x'), { ...createSeries('B', '#000'), id: 'B2', parts: [{ ...pointsOf([{ x: 1, y: 1 }]), id: 'Q' }] }] };
  const lines = formatTable(p, { layout: 'wide', decimal: '.', digits: 1, delimiter: '\t' }).split('\r\n');
  expect(lines[0]).toBe('A x\tA y\tB x\tB y');
  expect(lines[1]).toBe('0.0\t0.0\t1.0\t1.0');
  expect(lines[2]).toBe('5.0\t0.0\t\t');
});

test('-0 yazılmaz', () => {
  const p: Project = { ...proj('x'), series: [{ ...createSeries('Z', '#000'), id: 'Z', parts: [{ ...pointsOf([{ x: 0, y: -0.001 }]), id: 'Q' }] }] };
  expect(formatTable(p, { layout: 'long', decimal: '.', digits: 2, delimiter: '\t' }).split('\r\n')[1]).toBe('Z\t0.00\t0.00');
});

test('ayırıcı içeren seri adı tırnaklanır', () => {
  const p: Project = { ...proj('x'), series: [{ ...seriesA('x'), name: 'Numune "A", 25°C' }] };
  expect(formatTable(p, { layout: 'wide', decimal: '.', digits: 0, delimiter: ',' }).split('\r\n')[0])
    .toBe('"Numune ""A"", 25°C x","Numune ""A"", 25°C y"');
});

test('kapalı döngüde eklem noktası bir kez yazılır', () => {
  const tri: Series = {
    ...createSeries('T', '#000'), id: 'T', order: 'path',
    parts: [
      { ...lineOf({ x: 0, y: 0 }, { x: 10, y: 0 }, 2), id: 'L1' },
      { ...lineOf({ x: 10, y: 0 }, { x: 0, y: 10 }, 2), id: 'L2' },
      { ...lineOf({ x: 0, y: 10 }, { x: 0, y: 0 }, 2), id: 'L3' },
    ],
    joints: [
      { a: ['L1', 'end'], b: ['L2', 'start'], kind: 'corner' },
      { a: ['L2', 'end'], b: ['L3', 'start'], kind: 'corner' },
      { a: ['L3', 'end'], b: ['L1', 'start'], kind: 'corner' },
    ],
  };
  expect(seriesDataPoints({ ...proj('path'), series: [tri] }, 'T').map(p => [p.x, p.y])).toEqual([[0, 0], [10, 0], [0, 10]]);
});

test('basamak aralık dışı → ExportError', () => {
  expect(() => formatTable(proj('x'), { layout: 'wide', decimal: '.', digits: 500, delimiter: '\t' })).toThrow(ExportError);
});

describe('exportText', () => {
  const two: Project = {
    ...createProject(), calibration: identity,
    series: [{ ...createSeries('A', '#000'), id: 'A', parts: [{ ...lineOf({ x: 0, y: 0 }, { x: 1, y: 1 }, 2), id: 'L' }] }],
  };
  const settings = (decimal: '.' | ',', layout: 'wide' | 'long' = 'long', digits = 2) => ({ decimal, digits, layout });

  test('panoya: sekme; CSV: ondalığa göre ayırıcı', () => {
    expect(exportText(two, settings('.'), 'clipboard').split('\r\n')[0]).toBe('series\tx\ty');
    expect(exportText(two, settings('.'), 'csv').split('\r\n')[0]).toBe('series,x,y');
    const comma = exportText(two, settings(','), 'csv').split('\r\n');
    expect(comma[0]).toBe('series;x;y');
    expect(comma[1]).toBe('A;0,00;0,00');
    expect(exportText(two, settings(','), 'clipboard').split('\r\n')[1]).toBe('A\t0,00\t0,00');
  });

  test('seri adında ayırıcı, tırnak ve satır sonu tırnaklanır', () => {
    const p: Project = { ...two, series: [{ ...two.series[0], name: 'A;"B"\nC' }] };
    const rows = exportText(p, settings(','), 'csv');
    expect(rows.split('\r\n')[1]).toBe('"A;""B""\nC";0,00;0,00');
  });

  test('kalibrasyonsuz → ExportError', () => {
    expect(() => exportText({ ...two, calibration: null }, settings('.'), 'csv')).toThrow(ExportError);
  });
});

describe('exportFileName', () => {
  test.each([
    ['fig.1.png', 'csv', 'fig.1.csv'],
    ['dir/a.png', 'ouzoplot.json', 'a.ouzoplot.json'],
    ['C:\\x\\b.jpg', 'csv', 'b.csv'],
    [null, 'csv', 'ouzoplot.csv'],
    ['.png', 'csv', 'ouzoplot.csv'],
    ['noext', 'csv', 'noext.csv'],
  ] as const)('%s → %s', (name, ext, want) => {
    expect(exportFileName(name, ext)).toBe(want);
  });
});
