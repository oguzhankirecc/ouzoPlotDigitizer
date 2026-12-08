import type { Project } from './types';

/** True when the project holds work that a new image would discard. */
export function hasWork(p: Project): boolean {
  return p.calibration !== null || p.series.length > 0;
}
