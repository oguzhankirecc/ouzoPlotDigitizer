import { parseProject, serializeProject } from '../core/projectFile';
import { createProject } from '../core/model';
import { createIdbStorage, createMemoryStorage, type ProjectStorage } from '../storage/projectStorage';
import { restoreAutosave, startAutosave } from './autosave';
import { createAppStore, currentProject } from './store';

const decode = async () => ({ width: 1000, height: 800, source: {} as CanvasImageSource });
const image = { name: 'f.png', dataUrl: 'data:image/png;base64,AA' };
const mk = () => createAppStore({ decode });

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

function counting(inner: ProjectStorage) {
  const calls = { save: 0 };
  return { calls, storage: { ...inner, save: async (t: string) => { calls.save++; await inner.save(t); } } as ProjectStorage };
}

test('görsel yokken hiçbir şey yazılmaz; açılışta boş durum mevcut kaydı ezmez', async () => {
  const saved = serializeProject({ ...createProject(), image });
  const mem = createMemoryStorage(saved);
  const store = mk();
  startAutosave(store, mem, 600);
  store.getState().setExportSettings({ digits: 3 });
  store.getState().addSeries();
  await vi.advanceTimersByTimeAsync(2000);
  expect(mem.value).toBe(saved);
});

test('değişiklik gecikmeli ve tek yazmayla kaydedilir', async () => {
  const mem = createMemoryStorage();
  const { calls, storage } = counting(mem);
  const store = mk();
  await store.getState().loadImage(image);
  startAutosave(store, storage, 600);
  for (let i = 0; i < 10; i++) store.getState().addSeries();
  await vi.advanceTimersByTimeAsync(500);
  expect(calls.save).toBe(0);
  await vi.advanceTimersByTimeAsync(200);
  expect(calls.save).toBe(1);
  expect(parseProject(mem.value!).series).toHaveLength(10);
});

test('dışa aktarma ayarı da yazdırır; iptal sonrası yazılmaz', async () => {
  const mem = createMemoryStorage();
  const store = mk();
  await store.getState().loadImage(image);
  const stop = startAutosave(store, mem, 100);
  store.getState().setExportSettings({ layout: 'long' });
  await vi.advanceTimersByTimeAsync(150);
  expect(parseProject(mem.value!).export.layout).toBe('long');
  store.getState().setExportSettings({ digits: 2 });
  stop();
  await vi.advanceTimersByTimeAsync(500);
  expect(parseProject(mem.value!).export.digits).toBe(6);
});

test('geri yükleme: seri, görsel ve ayarlar geri gelir', async () => {
  const first = mk();
  await first.getState().loadImage(image);
  first.getState().addSeries('Numune');
  first.getState().setExportSettings({ decimal: ',' });
  const mem = createMemoryStorage(serializeProject(currentProject(first.getState())));
  const second = mk();
  expect(await restoreAutosave(second, mem)).toBe(true);
  expect(second.getState().history.present.series[0].name).toBe('Numune');
  expect(second.getState().decoded).not.toBeNull();
  expect(second.getState().exportSettings.decimal).toBe(',');
});

test('çalışma varken geri yükleme dokunmaz', async () => {
  const store = mk();
  await store.getState().loadImage(image);
  const h = store.getState().history;
  const mem = createMemoryStorage(serializeProject({ ...createProject(), image }));
  expect(await restoreAutosave(store, mem)).toBe(false);
  expect(store.getState().history).toBe(h);
});

test('bozuk veya görselsiz kayıt yok sayılır, temizlenir, hata kalmaz', async () => {
  for (const bad of ['bozuk{', JSON.stringify({ format: 'x' }), serializeProject(createProject())]) {
    const mem = createMemoryStorage(bad);
    const store = mk();
    expect(await restoreAutosave(store, mem)).toBe(false);
    expect(mem.value).toBeNull();
    expect(store.getState().error).toBeNull();
    expect(store.getState().decoded).toBeNull();
  }
});

test('kayıt yoksa false', async () => {
  expect(await restoreAutosave(mk(), createMemoryStorage())).toBe(false);
});

test('IndexedDB yokken (jsdom) sessiz no-op', async () => {
  const idb = createIdbStorage();
  expect(await idb.load()).toBeNull();
  await expect(idb.save('x')).resolves.toBeUndefined();
  await expect(idb.clear()).resolves.toBeUndefined();
});

test('kayıt başarısız olursa bir kez uyarı; sonraki başarılı kayıt uyarıyı yeniden kurar', async () => {
  let fail = true;
  const storage: ProjectStorage = { load: async () => null, clear: async () => {}, save: async () => { if (fail) throw new Error('quota'); } };
  const store = mk();
  await store.getState().loadImage(image);
  startAutosave(store, storage, 600);
  store.getState().addSeries();
  await vi.advanceTimersByTimeAsync(700);
  expect(store.getState().error).toBe('error.autosaveFailed');
  store.getState().clearError();
  store.getState().addSeries();
  await vi.advanceTimersByTimeAsync(700);
  expect(store.getState().error).toBeNull();
  fail = false;
  store.getState().addSeries();
  await vi.advanceTimersByTimeAsync(700);
  fail = true;
  store.getState().addSeries();
  await vi.advanceTimersByTimeAsync(700);
  expect(store.getState().error).toBe('error.autosaveFailed');
});

test('görsel kapatılınca otomatik kayıt silinir; geri yüklenen proje "kaydedilmemiş" sayılır', async () => {
  const storage = createMemoryStorage();
  const s = mk();
  startAutosave(s, storage, 10);
  await s.getState().loadImage(image);
  s.getState().addSeries('A');
  await vi.advanceTimersByTimeAsync(20);
  expect(storage.value).not.toBeNull();
  const t = mk();
  await restoreAutosave(t, storage);
  expect(t.getState().savedPresent).toBeNull();
  s.getState().closeImage();
  await vi.advanceTimersByTimeAsync(20);
  expect(storage.value).toBeNull();
});
