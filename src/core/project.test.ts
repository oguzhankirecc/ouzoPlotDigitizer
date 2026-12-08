import { createProject, createSeries } from './model';
import { hasWork } from './project';

test('hasWork', () => {
  expect(hasWork(createProject())).toBe(false);
  expect(hasWork({ ...createProject(), series: [createSeries('A', '#000')] })).toBe(true);
  expect(hasWork({
    ...createProject(),
    calibration: {
      x: { p1: { x: 0, y: 0 }, v1: 0, p2: { x: 1, y: 0 }, v2: 1, scale: 'linear' },
      y: { p1: { x: 0, y: 0 }, v1: 0, p2: { x: 0, y: 1 }, v2: 1, scale: 'linear' },
    },
  })).toBe(true);
});
