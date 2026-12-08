import { useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { firstImageFile, readImageFile } from '../canvas/imageInput';
import { hasWork } from '../core/project';
import { useAppStore } from '../state/store';
import { isTextField } from './textField';

/** One path for every way an image arrives: file picker, drop, paste. */
export function useImageIntake() {
  const store = useAppStore();
  const { t } = useTranslation();

  const accept = useCallback(async (file: File) => {
    const s = store.getState();
    let image;
    try {
      image = await readImageFile(file);
    } catch {
      s.setError('error.notImage');
      return;
    }
    if (hasWork(store.getState().history.present) && !window.confirm(t('confirm.replaceWork'))) return;
    await store.getState().loadImage(image);
  }, [store, t]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (isTextField(e.target)) return;
      const file = firstImageFile(e.clipboardData);
      if (!file) return;
      e.preventDefault();
      void accept(file);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [accept]);

  // Drops anywhere in the window: a near miss must not let the browser open the file and unload the app.
  useEffect(() => {
    const onDragOver = (e: DragEvent) => e.preventDefault();
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      const dt = e.dataTransfer;
      const file = firstImageFile(dt) ?? dt?.files?.[0] ?? null;
      if (file) void accept(file);
    };
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
    };
  }, [accept]);

  return { accept };
}
