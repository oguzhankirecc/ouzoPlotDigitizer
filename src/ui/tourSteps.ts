import type { Tool } from '../state/store';

/** One stop of the tutorial: its text lives under `tour.steps.<id>`; `target` names a `data-tour` element. */
export interface TourStep { id: string; target: string | null; tool?: Tool }

export const TOUR_STEPS: readonly TourStep[] = [
  { id: 'welcome', target: null },
  { id: 'open', target: 'open' },
  { id: 'calibrate', target: 'calibrate', tool: 'calibrate' },
  { id: 'select', target: 'select', tool: 'select' },
  { id: 'point', target: 'point', tool: 'point' },
  { id: 'line', target: 'line', tool: 'line' },
  { id: 'spline', target: 'spline', tool: 'spline' },
  { id: 'freehand', target: 'freehand', tool: 'freehand' },
  { id: 'eyedropper', target: 'eyedropper', tool: 'eyedropper' },
  { id: 'auto', target: 'auto', tool: 'auto' },
  { id: 'readx', target: 'readx', tool: 'select' },
  { id: 'snap', target: 'snap', tool: 'select' },
  { id: 'series', target: 'series' },
  { id: 'undo', target: null },
  { id: 'view', target: 'view' },
  { id: 'file', target: 'file' },
  { id: 'done', target: 'help' },
];
