/** Where the last project is kept between visits. Every implementation must swallow its own failures. */
export interface ProjectStorage {
  load(): Promise<string | null>;
  save(text: string): Promise<void>;
  clear(): Promise<void>;
}

export function createMemoryStorage(initial: string | null = null): ProjectStorage & { value: string | null } {
  const s = {
    value: initial,
    async load() { return s.value; },
    async save(text: string) { s.value = text; },
    async clear() { s.value = null; },
  };
  return s;
}

const DB = 'ouzoplot';
const STORE = 'kv';
const KEY = 'last';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  try {
    if (typeof indexedDB === 'undefined') return undefined;
    const db = await openDb();
    try {
      return await new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  } catch {
    return undefined;
  }
}

/** IndexedDB-backed storage; without IndexedDB, or on any error, it quietly keeps nothing. */
export function createIdbStorage(): ProjectStorage {
  return {
    async load() {
      const v = await run('readonly', s => s.get(KEY));
      return typeof v === 'string' ? v : null;
    },
    async save(text) { await run('readwrite', s => s.put(text, KEY)); },
    async clear() { await run('readwrite', s => s.delete(KEY)); },
  };
}
