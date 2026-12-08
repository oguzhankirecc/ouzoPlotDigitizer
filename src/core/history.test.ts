import { setN } from './commands';
import { apply, canRedo, canUndo, createHistory, redo, undo } from './history';
import { createProject, createSeries, findPart, lineOf } from './model';
import type { Project } from './types';

const base: Project = { ...createProject(), series: [{ ...createSeries('A', '#000'), id: 'A', parts: [{ ...lineOf({ x: 0, y: 0 }, { x: 10, y: 0 }), id: 'L' }] }] };

test('apply / undo / redo', () => {
  let h = createHistory(base);
  expect(canUndo(h)).toBe(false);
  h = apply(h, p => setN(p, 'A', 'L', 5));
  expect(findPart(h.present.series[0], 'L')).toMatchObject({ n: 5 });
  h = undo(h); expect(h.present).toBe(base); expect(canRedo(h)).toBe(true);
  h = redo(h); expect(findPart(h.present.series[0], 'L')).toMatchObject({ n: 5 });
});

test('yeni işlem ileri geçmişi temizler', () => {
  let h = apply(createHistory(base), p => setN(p, 'A', 'L', 5));
  h = apply(undo(h), p => setN(p, 'A', 'L', 7));
  expect(canRedo(h)).toBe(false);
});

test('değişmeyen işlem geçmişe girmez; 200 sınırı', () => {
  let h = createHistory(base);
  expect(apply(h, p => p)).toBe(h);
  for (let i = 0; i < 250; i++) h = apply(h, p => setN(p, 'A', 'L', 2 + (i % 5)));
  expect(h.past).toHaveLength(200);
});

test('boş geçmişte undo/redo aynen döner', () => {
  const h = createHistory(base);
  expect(undo(h)).toBe(h); expect(redo(h)).toBe(h);
});
