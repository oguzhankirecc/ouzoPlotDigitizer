import {
  CAL_SLOTS, draftFromCalibration, draftToCalibration, emptyDraft, nextSlot, parseNumber, type CalDraft,
} from './calibrationDraft';
import type { Calibration } from './types';

const full = (): CalDraft => ({
  points: { x1: { x: 100, y: 700 }, x2: { x: 900, y: 700 }, y1: { x: 100, y: 700 }, y2: { x: 100, y: 100 } },
  values: { x1: '0', x2: '10', y1: '0', y2: '60' },
  scale: { x: 'linear', y: 'linear' },
});
const firstIssue = (d: CalDraft) => {
  const r = draftToCalibration(d);
  return r.ok ? null : r.issues[0];
};

test('CAL_SLOTS sırası', () => {
  expect(CAL_SLOTS).toEqual(['x1', 'x2', 'y1', 'y2']);
});

test('parseNumber', () => {
  expect(parseNumber('1,5')).toBe(1.5);
  expect(parseNumber(' 2 ')).toBe(2);
  expect(parseNumber('1e3')).toBe(1000);
  expect(parseNumber('-0.5')).toBe(-0.5);
  expect(Object.is(parseNumber('-0'), 0)).toBe(true);
  for (const bad of ['abc', '', '   ', '1,2,3', '1.000,5', 'Infinity', '-Infinity', 'NaN']) expect(parseNumber(bad)).toBeNull();
});

test('nextSlot', () => {
  const d = emptyDraft();
  expect(nextSlot(d)).toBe('x1');
  expect(nextSlot({ ...d, points: { ...d.points, x1: { x: 0, y: 0 }, x2: { x: 1, y: 0 } } })).toBe('y1');
  expect(nextSlot(full())).toBeNull();
  expect(nextSlot({ ...full(), points: { ...full().points, x2: null } })).toBe('x2');
});

test('tam ve geçerli taslak kalibrasyon verir', () => {
  const r = draftToCalibration(full());
  expect(r).toEqual({
    ok: true,
    cal: {
      x: { p1: { x: 100, y: 700 }, v1: 0, p2: { x: 900, y: 700 }, v2: 10, scale: 'linear' },
      y: { p1: { x: 100, y: 700 }, v1: 0, p2: { x: 100, y: 100 }, v2: 60, scale: 'linear' },
    },
  });
});

test('sorunlar sırayla: eksik nokta, eksik değer, bozuk sayı', () => {
  const d = full();
  expect(firstIssue({ ...d, points: { ...d.points, y2: null } })).toEqual({ code: 'missingPoint', slot: 'y2' });
  expect(firstIssue({ ...d, points: { ...d.points, y2: null }, values: { ...d.values, x1: '' } }))
    .toEqual({ code: 'missingPoint', slot: 'y2' });
  expect(firstIssue({ ...d, values: { ...d.values, x2: ' ' } })).toEqual({ code: 'missingValue', slot: 'x2' });
  expect(firstIssue({ ...d, values: { ...d.values, y1: 'abc' } })).toEqual({ code: 'badNumber', slot: 'y1' });
});

test('dönüşüm hataları sorun koduna çevrilir', () => {
  const d = full();
  expect(firstIssue({ ...d, scale: { x: 'log', y: 'linear' } })).toEqual({ code: 'logNonPositive', axis: 'x' });
  expect(firstIssue({ ...d, values: { ...d.values, y2: '0' } })).toEqual({ code: 'sameValue', axis: 'y' });
  expect(firstIssue({ ...d, points: { ...d.points, y2: { x: 500, y: 700 } } })).toEqual({ code: 'degenerate' });
});

test('gidiş-dönüş', () => {
  const r = draftToCalibration(full());
  if (!r.ok) throw new Error('unexpected');
  const cal: Calibration = { ...r.cal, x: { ...r.cal.x, v1: 0.001, v2: 1000, scale: 'log' } };
  expect(draftToCalibration(draftFromCalibration(cal))).toEqual({ ok: true, cal });
  expect(draftFromCalibration(null)).toEqual(emptyDraft());
});
