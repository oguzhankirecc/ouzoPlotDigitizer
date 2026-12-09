import type { StoreApi } from 'zustand/vanilla';
import { parseProject } from '../core/projectFile';
import type { AppState } from '../state/store';

/** Loads the bundled example project; shows an error when it cannot be fetched or read. */
export async function loadExample(store: StoreApi<AppState>): Promise<void> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}examples/ornek.ouzoplot.json`);
    if (!res.ok) throw new Error(String(res.status));
    await store.getState().loadProject(parseProject(await res.text()));
  } catch {
    store.getState().setError('error.exampleFailed');
  }
}

/** Starts the tutorial, opening the example project first when there is no image to try the tools on. */
export async function startTour(store: StoreApi<AppState>): Promise<void> {
  store.getState().setHelpOpen(false);
  if (!store.getState().decoded) await loadExample(store);
  store.getState().setTourStep(0);
}
