import { fill, redLineImage } from '../test/pixels';
import { createAppStore } from './store';

const img = { name: 'fig.png', dataUrl: 'data:image/png;base64,AA' };
async function loaded(readPixels: () => ReturnType<typeof redLineImage> | null = redLineImage) {
  const s = createAppStore({ decode: async () => ({ width: 200, height: 200, source: {} as CanvasImageSource }), readPixels });
  s.getState().setViewSize(800, 600);
  await s.getState().loadImage(img);
  return s;
}
type S = Awaited<ReturnType<typeof loaded>>;
const series = (s: S) => s.getState().history.present.series;

test('yüklemede pikseller ve arka plan rengi kurulur', async () => {
  const s = await loaded();
  expect(s.getState().pixels?.width).toBe(200);
  expect(s.getState().background).toEqual([255, 255, 255]);
});

test('readPixels atarsa veya null dönerse uygulama çalışır, pikseller yok', async () => {
  const a = await loaded(() => { throw new Error('tainted'); });
  expect(a.getState().pixels).toBeNull();
  expect(a.getState().decoded).not.toBeNull();
  const b = await loaded(() => null);
  expect(b.getState().pixels).toBeNull();
});

test('snapAt: kapalıyken aynen; açıkken çizgi merkezine; uzakta aynen', async () => {
  const s = await loaded();
  expect(s.getState().snapEnabled).toBe(false);
  expect(s.getState().snapAt({ x: 50, y: 96 }, 10, null)).toEqual({ x: 50, y: 96 });
  s.getState().toggleSnap();
  const q = s.getState().snapAt({ x: 50, y: 96 }, 10, null);
  expect(q.x).toBeCloseTo(50, 6);
  expect(Math.abs(q.y - 100.5)).toBeLessThanOrEqual(0.5);
  expect(s.getState().snapAt({ x: 50, y: 30 }, 10, null)).toEqual({ x: 50, y: 30 });
});

test('pikseller yokken snap no-op', async () => {
  const s = await loaded(() => null);
  s.getState().toggleSnap();
  expect(s.getState().snapAt({ x: 50, y: 96 }, 10, null)).toEqual({ x: 50, y: 96 });
});

test('pickColor: seri oluşur, renk ve varsayılan tolerans, tek geçmiş girdisi', async () => {
  const s = await loaded();
  s.getState().setTool('eyedropper');
  s.getState().pickColor({ x: 50, y: 100 });
  expect(series(s)).toHaveLength(1);
  expect(series(s)[0].detect).toEqual({ color: '#ff0000', tolerance: 25 });
  expect(s.getState().history.past).toHaveLength(1);
});

test('pickColor: görsel dışı yok sayılır', async () => {
  const s = await loaded();
  const h = s.getState().history;
  s.getState().pickColor({ x: -5, y: 10 });
  s.getState().pickColor({ x: 200, y: 10 });
  expect(s.getState().history).toBe(h);
  expect(s.getState().error).toBeNull();
});

test('pickColor: kilitli seri uyarı; piksel yok uyarı', async () => {
  const s = await loaded();
  s.getState().addSeries();
  s.getState().setSeriesLocked(series(s)[0].id, true);
  s.getState().pickColor({ x: 50, y: 100 });
  expect(s.getState().error).toBe('error.seriesLocked');
  expect(series(s)[0].detect).toBeUndefined();
  const t = await loaded(() => null);
  t.getState().pickColor({ x: 50, y: 100 });
  expect(t.getState().error).toBe('error.noPixels');
});

test('pickColor eski toleransı korur', async () => {
  const s = await loaded();
  s.getState().pickColor({ x: 50, y: 100 });
  s.getState().setTolerance(40);
  s.getState().pickColor({ x: 10, y: 10 });
  expect(series(s)[0].detect).toEqual({ color: '#ffffff', tolerance: 40 });
});

test('setTolerance art arda tek geçmiş girdisi; undo eski değere döner', async () => {
  const s = await loaded();
  s.getState().pickColor({ x: 50, y: 100 });
  const past = s.getState().history.past.length;
  for (const t of [30, 40, 50.4]) s.getState().setTolerance(t);
  expect(series(s)[0].detect?.tolerance).toBe(50);
  expect(s.getState().history.past).toHaveLength(past + 1);
  s.getState().undo();
  expect(series(s)[0].detect?.tolerance).toBe(25);
  s.getState().setTolerance(500);
  expect(series(s)[0].detect?.tolerance).toBe(100);
  s.getState().setTolerance(NaN);
  expect(series(s)[0].detect?.tolerance).toBe(100);
});

test('detect yokken setTolerance etkisiz', async () => {
  const s = await loaded();
  s.getState().addSeries();
  const h = s.getState().history;
  s.getState().setTolerance(40);
  expect(s.getState().history).toBe(h);
});

test('requestMask: etkin serinin rengine göre sayım', async () => {
  const s = await loaded();
  expect(await s.getState().requestMask()).toBeNull();
  s.getState().pickColor({ x: 50, y: 100 });
  const r = await s.getState().requestMask();
  expect(r?.count).toBe(600);
  expect(r?.width).toBe(200);
});

test('snapAt serinin rengini kullanır; seriye bağlı değilse arka plan kuralı', async () => {
  const s = await loaded(() => { const im = redLineImage(); fill(im, 150, 20, 160, 30, [0, 0, 255]); return im; });
  s.getState().toggleSnap();
  s.getState().pickColor({ x: 155, y: 25 });                   // seri mavi
  const id = series(s)[0].id;
  expect(s.getState().snapAt({ x: 50, y: 96 }, 10, id)).toEqual({ x: 50, y: 96 });   // yakında mavi yok
  const r = s.getState().snapAt({ x: 50, y: 96 }, 10, null);
  expect(Math.abs(r.y - 100.5)).toBeLessThanOrEqual(0.5);
});
