import { exportTextAtX, formatTableAtX, parseXList, seriesAtX } from './atX';
import { addPart, addSeries, setDetached } from './commands';
import { createProject, createSeries, lineOf, pointsOf, splineOf } from './model';
import type { Calibration, Project } from './types';

/** x: pixel 100…900 = 0…10; y: pixel 700…100 = 0…60 (linear). */
const lin: Calibration = {
  x: { p1: { x: 100, y: 700 }, v1: 0, p2: { x: 900, y: 700 }, v2: 10, scale: 'linear' },
  y: { p1: { x: 100, y: 700 }, v1: 0, p2: { x: 100, y: 100 }, v2: 60, scale: 'linear' },
};
function project(cal: Calibration | null = lin): { p: Project; id: string } {
  const s = { ...createSeries('A', '#e8590c'), id: 'A' };
  return { p: { ...addSeries({ ...createProject(), calibration: cal }, s) }, id: 'A' };
}
const near = (a: number[], b: number[], d = 1e-6) => {
  expect(a).toHaveLength(b.length);
  a.forEach((v, i) => expect(Math.abs(v - b[i])).toBeLessThan(d));
};

describe('seriesAtX', () => {
  test('doğru: x ara değerinde y; uçlar dahil; aralık dışında boş', () => {
    const { p, id } = project();
    const q = addPart(p, id, lineOf({ x: 100, y: 700 }, { x: 900, y: 100 }));   // (0,0) → (10,60)
    near(seriesAtX(q, id, 5), [30]);
    near(seriesAtX(q, id, 0), [0]);
    near(seriesAtX(q, id, 10), [60]);
    expect(seriesAtX(q, id, -0.01)).toEqual([]);
    expect(seriesAtX(q, id, 10.01)).toEqual([]);
  });

  test('eğri geri dönerse birden çok kesişim; yol sırasıyla', () => {
    const { p, id } = project();
    // Kontroller (x,y) veri: (0,0) → (4,40) → (8,0) → tepeden geçen "S" yerine zigzag
    const px = (x: number, y: number) => ({ x: 100 + x * 80, y: 700 - y * 10 });
    const q = addPart(p, id, splineOf([px(0, 0), px(8, 10), px(2, 20), px(10, 30)]));
    const ys = seriesAtX(q, id, 5);
    expect(ys).toHaveLength(3);
    expect(ys[0]).toBeLessThan(ys[1]);
    expect(ys[1]).toBeLessThan(ys[2]);   // yol yukarı doğru gidiyor: yol sırası = y sırası
    const two = seriesAtX(addPart(p, id, lineOf(px(0, 10), px(10, 10))), id, 3);
    near(two, [10]);
    // İki ayrı parça aynı x'te → iki değer, parça sırasıyla.
    const both = addPart(addPart(p, id, lineOf(px(0, 10), px(10, 10))), id, lineOf(px(0, 40), px(10, 20)));
    near(seriesAtX(both, id, 5), [10, 30]);
  });

  test('bağlantı noktasında aynı y iki kez yazılmaz', () => {
    const { p, id } = project();
    const px = (x: number, y: number) => ({ x: 100 + x * 80, y: 700 - y * 10 });
    const q = addPart(addPart(p, id, lineOf(px(0, 0), px(5, 20))), id, lineOf(px(5, 20), px(10, 0)));
    near(seriesAtX(q, id, 5), [20]);
  });

  test('log x ekseni: x = const piksel çizgisidir', () => {
    const log: Calibration = { ...lin, x: { ...lin.x, v1: 1, v2: 1000, scale: 'log' } };   // 1…1000 over 800 px
    const { p, id } = project(log);
    const q = addPart(p, id, lineOf({ x: 100, y: 700 }, { x: 900, y: 100 }));
    // x = 10 → pikselde 1/3 yol (log10(10)/3) → y = 20
    near(seriesAtX(q, id, 10), [20]);
    near(seriesAtX(q, id, 100), [40]);
    expect(seriesAtX(q, id, 0)).toEqual([]);
    expect(seriesAtX(q, id, -3)).toEqual([]);
  });

  test('eğik eksenler: x değeri eksen çizgisi boyunca okunur', () => {
    const skew: Calibration = {
      x: { p1: { x: 100, y: 700 }, v1: 0, p2: { x: 900, y: 700 }, v2: 10, scale: 'linear' },
      y: { p1: { x: 100, y: 700 }, v1: 0, p2: { x: 160, y: 100 }, v2: 60, scale: 'linear' },
    };
    const { p, id } = project(skew);
    const q = addPart(p, id, lineOf({ x: 100, y: 700 }, { x: 960, y: 100 }));   // (0,0) → (10,60)
    near(seriesAtX(q, id, 5), [30], 1e-6);
  });

  test('ayrık parça noktaları birleştirir; noktalar parçası ve boş seri boş verir; kalibrasyon şart', () => {
    const { p, id } = project();
    const q = addPart(p, id, pointsOf([{ x: 100, y: 700 }, { x: 900, y: 100 }]));
    expect(seriesAtX(q, id, 5)).toEqual([]);
    expect(seriesAtX(p, id, 5)).toEqual([]);
    const line = addPart(p, id, lineOf({ x: 100, y: 700 }, { x: 900, y: 100 }));
    const partId = line.series[0].parts[0].id;
    const det = setDetached(line, id, partId, true);
    near(seriesAtX(det, id, 5), [30], 0.5);
    expect(() => seriesAtX(project(null).p, 'A', 1)).toThrow();
    expect(() => seriesAtX(p, 'yok', 1)).toThrow();
  });
});

describe('parseXList', () => {
  const xs = (t: string) => { const r = parseXList(t); if (!r.ok) throw new Error(r.issue); return r.xs; };
  test('ayırıcılar: boşluk, satır, noktalı virgül, boşluklu virgül; ondalık virgül', () => {
    expect(xs('0 5 10')).toEqual([0, 5, 10]);
    expect(xs('0, 5, 10')).toEqual([0, 5, 10]);
    expect(xs('0;5;10')).toEqual([0, 5, 10]);
    expect(xs('0\n5\r\n10')).toEqual([0, 5, 10]);
    expect(xs('0,5; 1,25')).toEqual([0.5, 1.25]);
    expect(xs('1e3 -2.5')).toEqual([1000, -2.5]);
  });
  test('a:adım:b aralığı; kayan nokta gürültüsü temizlenir; sıra korunur', () => {
    expect(xs('0:5:20')).toEqual([0, 5, 10, 15, 20]);
    expect(xs('0:0.1:0.3')).toEqual([0, 0.1, 0.2, 0.3]);
    expect(xs('10:-5:0')).toEqual([10, 5, 0]);
    expect(xs('1 0:2:4 9')).toEqual([1, 0, 2, 4, 9]);
  });
  test('a:*çarpan:b geometrik dizi', () => {
    expect(xs('1:*10:10000')).toEqual([1, 10, 100, 1000, 10000]);
    expect(xs('1:*2:8')).toEqual([1, 2, 4, 8]);
  });
  test('hatalar', () => {
    expect(parseXList('')).toEqual({ ok: false, issue: 'empty' });
    expect(parseXList('  \n ')).toEqual({ ok: false, issue: 'empty' });
    expect(parseXList('1 abc')).toEqual({ ok: false, issue: 'badNumber', token: 'abc' });
    expect(parseXList('0,5,10')).toEqual({ ok: false, issue: 'badNumber', token: '0,5,10' });
    for (const t of ['0:5', '0:0:5', '0:-1:5', '1:*1:5', '0:*2:5', '5:*2:1', '0:x:5']) expect(parseXList(t)).toMatchObject({ ok: false, issue: 'badRange' });
    expect(parseXList('0:0.0001:10')).toMatchObject({ ok: false, issue: 'tooMany' });
  });
});

describe('formatTableAtX', () => {
  function two() {
    const { p, id } = project();
    let q = addPart(p, id, lineOf({ x: 100, y: 700 }, { x: 900, y: 100 }));              // 0…10, y = 6x
    q = addSeries(q, { ...createSeries('B', '#1971c2'), id: 'B' });
    q = addPart(q, 'B', lineOf({ x: 500, y: 600 }, { x: 900, y: 600 }));               // 5…10, y = 10/… const
    return q;
  }
  const o = { layout: 'wide' as const, decimal: '.' as const, digits: 2, delimiter: ',' as const };
  test('geniş: ortak x sütunu; seride değer yoksa boş hücre; sayılar', () => {
    const t = formatTableAtX(two(), [0, 5, 10], o);
    expect(t.text.split('\r\n')).toEqual(['x,A,B', '0.00,0.00,', '5.00,30.00,10.00', '10.00,60.00,10.00']);
    expect(t).toMatchObject({ rows: 3, empty: 1, multi: 0 });
  });
  test('uzun: seri, x, y; değeri olmayan satır yazılmaz', () => {
    const t = formatTableAtX(two(), [0, 5], { ...o, layout: 'long' });
    expect(t.text.split('\r\n')).toEqual(['series,x,y', 'A,0.00,0.00', 'A,5.00,30.00', 'B,5.00,10.00']);
  });
  test('birden çok kesişim sayılır; geniş düzen ilkini alır, uzun hepsini yazar', () => {
    const { p, id } = project();
    const q = addPart(addPart(p, id, lineOf({ x: 100, y: 600 }, { x: 900, y: 600 })), id, lineOf({ x: 100, y: 500 }, { x: 900, y: 500 }));
    const w = formatTableAtX(q, [5], o);
    expect(w.multi).toBe(1);
    expect(w.text.split('\r\n')[1]).toBe('5.00,10.00');
    expect(formatTableAtX(q, [5], { ...o, layout: 'long' }).rows).toBe(2);
  });
  test('ondalık virgül + ayırıcı çakışması reddedilir; kalibrasyonsuz hata', () => {
    expect(() => formatTableAtX(two(), [1], { ...o, decimal: ',', delimiter: ',' })).toThrow();
    expect(() => formatTableAtX(two(), [1], { ...o, digits: 99 })).toThrow();
    expect(() => exportTextAtX(project(null).p, { decimal: '.', digits: 2, layout: 'wide' }, 'csv', [1])).toThrow();
  });
  test('hedefe göre ayırıcı: pano sekme, CSV ondalığa göre', () => {
    const q = two();
    expect(exportTextAtX(q, { decimal: '.', digits: 1, layout: 'wide' }, 'clipboard', [5]).text).toContain('5.0\t30.0\t10.0');
    expect(exportTextAtX(q, { decimal: ',', digits: 1, layout: 'wide' }, 'csv', [5]).text).toContain('5,0;30,0;10,0');
  });
});
