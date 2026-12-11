import type { StoreApi } from 'zustand/vanilla';
import { parseProject, serializeProject } from '../core/projectFile';
import type { ProjectStorage } from '../storage/projectStorage';
import { currentProject, type AppState } from './store';

/**
 * Loads the last saved project into an empty app. Does nothing when work is already open.
 * A saved project that cannot be read or has no image is deleted instead of shown as an error.
 */
export async function restoreAutosave(store: StoreApi<AppState>, storage: ProjectStorage): Promise<boolean> {
  if (store.getState().decoded) return false;
  const text = await storage.load();
  if (text === null || store.getState().decoded) return false;   // the user may have opened an image meanwhile
  try {
    await store.getState().loadProject(parseProject(text), { saved: false });
  } catch {
    await storage.clear();
    return false;
  }
  if (store.getState().decoded) return true;
  store.getState().clearError();
  await storage.clear();
  return false;
}

/**
 * Saves the project shortly after it changes, once an image is loaded. Returns a function that
 * stops it. Call after `restoreAutosave`, so an empty start never overwrites the saved work.
 */
export function startAutosave(store: StoreApi<AppState>, storage: ProjectStorage, delayMs = 600): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** Warn once per run of failures (e.g. storage full), not on every edit. */
  let warned = false;
  const save = async (text: string) => {
    try {
      await storage.save(text);
      warned = false;
    } catch {
      if (!warned) store.setState({ error: 'error.autosaveFailed' });
      warned = true;
    }
  };
  const unsubscribe = store.subscribe((s, prev) => {
    // Closing the image ends the work: nothing is restored next time.
    if (prev.decoded && !s.decoded) { clearTimeout(timer); void storage.clear().catch(() => {}); return; }
    if (s.history.present === prev.history.present && s.exportSettings === prev.exportSettings) return;
    if (!s.decoded) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const state = store.getState();
      if (state.decoded) void save(serializeProject(currentProject(state)));
    }, delayMs);
  });
  return () => { unsubscribe(); clearTimeout(timer); };
}
