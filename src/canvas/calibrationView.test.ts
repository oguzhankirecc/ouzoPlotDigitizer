import { emptyDraft, type CalDraft } from '../core/calibrationDraft';
import { createFakeContext } from '../test/fakeCanvas';
import { CAL_HIT_RADIUS, hitCalPoint } from './calibrationView';
import { drawScene } from './renderer';

const v1 = { scale: 1, offsetX: 0, offsetY: 0 };
const withPoints = (pts: Partial<CalDraft['points']>): CalDraft => ({ ...emptyDraft(), points: { ...emptyDraft().points, ...pts } });

test('8 px içi isabet, 8.5 px ıska', () => {
  expect(CAL_HIT_RADIUS).toBe(8);
  const d = withPoints({ x1: { x: 100, y: 100 } });
  expect(hitCalPoint(d, v1, { x: 108, y: 100 })).toBe('x1');
  expect(hitCalPoint(d, v1, { x: 108.5, y: 100 })).toBeNull();
});

test('iki nokta yarıçap içindeyse yakın olan; eşitlikte slot sırası', () => {
  const d = withPoints({ x1: { x: 100, y: 100 }, y1: { x: 104, y: 100 } });
  expect(hitCalPoint(d, v1, { x: 103, y: 100 })).toBe('y1');
  expect(hitCalPoint(d, v1, { x: 102, y: 100 })).toBe('x1');
});

test('yerleşmemiş nokta isabet etmez', () => {
  expect(hitCalPoint(emptyDraft(), v1, { x: 0, y: 0 })).toBeNull();
});

test('isabet ekran pikseliyle ölçülür', () => {
  const d = withPoints({ x2: { x: 10, y: 10 } });
  const v = { scale: 4, offsetX: 5, offsetY: 5 };          // ekranda (45, 45)
  expect(hitCalPoint(d, v, { x: 52, y: 45 })).toBe('x2');
  expect(hitCalPoint(d, v, { x: 54, y: 45 })).toBeNull();   // 9 ekran px = 2.25 görsel px
});

const image = { width: 400, height: 300, source: {} as CanvasImageSource };
const scene = (calibration: Parameters<typeof drawScene>[1]['calibration']) => {
  const ctx = createFakeContext();
  drawScene(ctx, { width: 400, height: 300, dpr: 1, viewport: v1, image, calibration });
  return ctx;
};
const texts = (ctx: ReturnType<typeof createFakeContext>) => ctx.calls.filter(c => c[0] === 'fillText').map(c => c[1]);

test('yalnız yerleşen noktalar etiketlenir', () => {
  const ctx = scene({ draft: withPoints({ x1: { x: 10, y: 10 } }), selected: null });
  expect(texts(ctx)).toEqual(['X1']);
});

test('aynı eksenin iki noktası kesikli çizgiyle bağlanır', () => {
  const one = scene({ draft: withPoints({ x1: { x: 10, y: 10 } }), selected: null });
  expect(one.calls.some(c => c[0] === 'setLineDash' && (c[1] as number[]).length > 0)).toBe(false);
  const two = scene({ draft: withPoints({ x1: { x: 10, y: 10 }, x2: { x: 90, y: 10 } }), selected: 'x2' });
  expect(two.calls.some(c => c[0] === 'setLineDash' && (c[1] as number[]).length > 0)).toBe(true);
  expect(texts(two)).toEqual(['X1', 'X2']);
});

test('kalibrasyon katmanı yoksa etiket yok', () => {
  expect(texts(scene(null))).toEqual([]);
});
