import en from './en.json';
import tr from './tr.json';

function flat(o: unknown, prefix = ''): [string, unknown][] {
  if (typeof o !== 'object' || o === null) return [[prefix, o]];
  return Object.entries(o).flatMap(([k, v]) => flat(v, prefix ? `${prefix}.${k}` : k));
}

test('tr ve en aynı anahtarlara sahip, değerler boş değil', () => {
  const a = flat(tr), b = flat(en);
  expect(a.map(([k]) => k).sort()).toEqual(b.map(([k]) => k).sort());
  for (const [k, v] of [...a, ...b]) expect(typeof v === 'string' && v.trim() !== '', k).toBe(true);
});
