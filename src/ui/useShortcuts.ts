import { useEffect } from 'react';
import { isEmptySelection } from '../state/selection';
import { useAppStore, type Tool } from '../state/store';
import { isControl, isTextField } from './textField';

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};
const TOOL_KEYS: Record<string, Tool> = { v: 'select', c: 'calibrate', p: 'point', l: 'line', s: 'spline', f: 'freehand', i: 'eyedropper', a: 'auto' };
const NUDGE = 1;
const NUDGE_SHIFT = 10;

/** App-wide keyboard shortcuts. Keys typed into a text field are left alone. */
export function useShortcuts(): void {
  const store = useAppStore();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || isTextField(e.target) || document.querySelector('[data-modal]')) return;
      const s = store.getState();
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();

      if (mod && !e.altKey && (k === 'z' || k === 'y')) {
        if (k === 'y' || e.shiftKey) s.redo(); else s.undo();
        e.preventDefault();
        return;
      }
      if (mod || e.altKey) return;

      const arrow = ARROWS[e.key];
      if (arrow) {
        if (e.target instanceof HTMLSelectElement) return;
        const step = (e.shiftKey ? NUDGE_SHIFT : NUDGE) / s.viewport.scale;
        if (s.calDraft && s.selectedCal) s.nudgeCal(arrow[0] * step, arrow[1] * step);
        else if (!isEmptySelection(s.selection)) s.nudgeSelection(arrow[0] * step, arrow[1] * step);
        else return;
        e.preventDefault();
        return;
      }
      if (e.key === 'Escape') {
        if (s.drawing) s.cancelDrawing();
        else if (s.selectedCal) s.selectCal(null);
        else if (!isEmptySelection(s.selection)) s.clearSelection();
        else if (s.tool !== 'select') s.setTool('select');
        return;
      }
      if (e.key === 'Enter') {
        if (!s.drawing || isControl(e.target)) return;
        s.finishDrawing();
        e.preventDefault();
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (isEmptySelection(s.selection)) return;
        s.deleteSelection();
        e.preventDefault();
        return;
      }
      if (e.key === '+' || e.key === '=' || e.key === '-') {
        s.stepN(e.key === '-' ? -1 : 1);
        e.preventDefault();
        return;
      }
      if (e.key === '?') { s.setHelpOpen(true); e.preventDefault(); return; }
      if (!s.decoded || e.shiftKey) return;
      if (k === 'g') { s.toggleSnap(); return; }
      const tool = TOOL_KEYS[k];
      if (tool) s.setTool(tool);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [store]);
}
