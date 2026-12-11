import { splineToPolyline } from '../core/spline';
import type { SplinePart, Vec2 } from '../core/types';
import { blank, drawPolyline } from '../test/raster';
import { createAppStore } from './store';

/** 600×400 image with a 2 px green sine line y = 200 + 80·sin(x/60). */
const lineY = (x: number) => 200 + 80 * Math.sin(x / 60);
function sineImage() {
  const img = blank(600, 400);
  const pts: Vec2[] = [];
  for (let x = 20; x <= 580; x += 2) pts.push({ x, y: lineY(x) });
  drawPolyline(img, pts, 2, [43, 138, 62]);
  return img;
}
async function loaded() {
  const s = createAppStore({ decode: async () => ({ width: 600, height: 400, source: {} as CanvasImageSource }), readPixels: sineImage });
  s.getState().setViewSize(600, 400);
  await s.getState().loadImage({ name: 'a.png', dataUrl: 'data:,' });
  return s;
}
type S = Awaited<ReturnType<typeof loaded>>;
const spline = (s: S) => s.getState().history.present.series[0].parts[0] as SplinePart;
/** Largest vertical gap between the curve and the sine line, inside the drawn range. */
const worst = (c: Vec2[]) => Math.max(...splineToPolyline(c).filter(q => q.x > 60 && q.x < 540).map(q => Math.abs(q.y - lineY(q.x))));
const clicks = [60, 130, 200, 270, 340, 410, 480, 540].map(x => ({ x, y: lineY(x) + 3 }));

describe('snap eğriyi çizgiye oturtur', () => {
  test('snap kapalıyken eğri tıklandığı gibi kalır', async () => {
    const s = await loaded();
    s.getState().setTool('spline');
    for (const p of clicks) s.getState().drawClick(p, 3);
    s.getState().finishDrawing();
    expect(spline(s).controls).toEqual(clicks);
  });

  test('snap açıkken eğri bitince gövde çizgiyi izler; bu ayrı bir geri alma adımıdır', async () => {
    const s = await loaded();
    s.getState().toggleSnap();
    s.getState().setTool('spline');
    for (const p of clicks) s.getState().drawClick(p, 3);
    s.getState().finishDrawing();
    expect(worst(spline(s).controls)).toBeLessThan(1.5);
    expect(spline(s).controls.length).toBeGreaterThanOrEqual(clicks.length);
    s.getState().undo();
    expect(spline(s).controls).toEqual(clicks);
  });

  test('serbest çizim de snap açıkken çizgiye oturur', async () => {
    const s = await loaded();
    s.getState().toggleSnap();
    s.getState().setTool('freehand');
    s.getState().beginStroke({ x: 60, y: lineY(60) + 4 });
    for (let x = 62; x <= 540; x += 4) s.getState().extendStroke({ x, y: lineY(x) + 4 }, 1);
    s.getState().endStroke(5);
    expect(worst(spline(s).controls)).toBeLessThan(1.5);
  });
});
