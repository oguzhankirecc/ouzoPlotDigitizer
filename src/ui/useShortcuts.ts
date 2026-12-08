import { useEffect } from 'react';
import { useAppStore } from '../state/store';
import { isTextField } from './textField';

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};
const NUDGE = 1;
const NUDGE_SHIFT = 10;

/** App-wide keyboard shortcuts. Keys typed into a text field are left alone. */
export function useShortcuts(): void {
  const store = useAppStore();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || isTextField(e.target)) return;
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
        if (e.target instanceof HTMLSelectElement || !s.calDraft || !s.selectedCal) return;
        const step = (e.shiftKey ? NUDGE_SHIFT : NUDGE) / s.viewport.scale;
        s.nudgeCal(arrow[0] * step, arrow[1] * step);
        e.preventDefault();
        return;
      }
      if (e.key === 'Escape') {
        if (s.selectedCal) s.selectCal(null);
        else if (s.tool === 'calibrate') s.setTool('select');
        return;
      }
      if (!s.decoded || e.shiftKey) return;
      if (k === 'c') s.setTool('calibrate');
      else if (k === 'v') s.setTool('select');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [store]);
}
