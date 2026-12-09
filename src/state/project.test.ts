import { parseProject, serializeProject } from '../core/projectFile';
import { createProject, createSeries, lineOf } from '../core/model';
import type { Project } from '../core/types';
import { createAppStore, currentProject } from './store';

const decode = async () => ({ width: 1000, height: 800, source: {} as CanvasImageSource });
const image = { name: 'f.png', dataUrl: 'data:image/png;base64,AA' };
const sample = (): Project => ({
  ...createProject(), image,
  series: [
    { ...createSeries('A', '#e8590c'), id: 'A', parts: [{ ...lineOf({ x: 0, y: 0 }, { x: 10, y: 10 }), id: 'L' }] },
    { ...createSeries('B', '#1971c2'), id: 'B' },
  ],
  export: { decimal: ',', digits: 3, layout: 'long' },
});

test('dışa aktarma ayarları varsayılan, yama ile değişir ve geçmişe girmez', () => {
  const s = createAppStore({ decode });
  expect(s.getState().exportSettings).toEqual({ decimal: '.', digits: 6, layout: 'wide' });
  const h = s.getState().history;
  s.getState().setExportSettings({ decimal: ',' });
  expect(s.getState().exportSettings).toEqual({ decimal: ',', digits: 6, layout: 'wide' });
  expect(s.getState().history).toBe(h);
});

test('basamak 0–15 aralığına çekilir; tamsayı olmayan yok sayılır', () => {
  const s = createAppStore({ decode });
  s.getState().setExportSettings({ digits: 99999 });
  expect(s.getState().exportSettings.digits).toBe(15);
  s.getState().setExportSettings({ digits: -1 });
  expect(s.getState().exportSettings.digits).toBe(0);
  s.getState().setExportSettings({ digits: 4 });
  for (const bad of [2.5, NaN, Infinity]) s.getState().setExportSettings({ digits: bad });
  expect(s.getState().exportSettings.digits).toBe(4);
});

test('Ctrl+Z dışa aktarma ayarını geri sarmaz', async () => {
  const s = createAppStore({ decode });
  await s.getState().loadImage(image);
  s.getState().addSeries();
  s.getState().setExportSettings({ layout: 'long' });
  s.getState().undo();
  expect(s.getState().exportSettings.layout).toBe('long');
});

test('loadProject geçmişi sıfırlar ve durumu kurar', async () => {
  const s = createAppStore({ decode });
  s.getState().setViewSize(800, 600);
  await s.getState().loadProject(sample());
  const g = s.getState();
  expect(g.history.present.series).toHaveLength(2);
  expect(g.history.past).toHaveLength(0);
  expect(g.activeSeriesId).toBe('A');
  expect(g.exportSettings).toEqual({ decimal: ',', digits: 3, layout: 'long' });
  expect(g.tool).toBe('select');
  expect(g.calDraft).toBeNull();
  expect(g.decoded?.width).toBe(1000);
  expect(g.error).toBeNull();
});

test('görselsiz proje reddedilir; mevcut çalışma aynen kalır', async () => {
  const s = createAppStore({ decode });
  await s.getState().loadImage(image);
  s.getState().addSeries();
  const h = s.getState().history;
  await s.getState().loadProject({ ...sample(), image: null });
  expect(s.getState().error).toBe('error.noProjectImage');
  expect(s.getState().history).toBe(h);
});

test('görsel çözülemezse decodeFailed; mevcut çalışma aynen kalır', async () => {
  const s = createAppStore({ decode });
  await s.getState().loadImage(image);
  const h = s.getState().history;
  const bad = createAppStore({ decode: async () => { throw new Error('x'); } });
  await bad.getState().loadProject(sample());
  expect(bad.getState().error).toBe('error.decodeFailed');
  expect(bad.getState().decoded).toBeNull();
  expect(s.getState().history).toBe(h);
});

test('currentProject ayarları projeye yazar; dosya döngüsünden geçer', async () => {
  const s = createAppStore({ decode });
  await s.getState().loadProject(sample());
  s.getState().setExportSettings({ digits: 2 });
  const p = currentProject(s.getState());
  expect(p.export).toEqual({ decimal: ',', digits: 2, layout: 'long' });
  expect(parseProject(serializeProject(p)).series).toHaveLength(2);
});
