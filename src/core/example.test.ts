import text from '../../public/examples/ornek.ouzoplot.json?raw';
import { seriesDataPoints } from './export';
import { parseProject } from './projectFile';

test('örnek proje dosyası geçerli: görsel, kalibrasyon, eğri ve 10 nokta', () => {
  const p = parseProject(text);
  expect(p.image?.dataUrl.startsWith('data:image/png')).toBe(true);
  expect(p.calibration).not.toBeNull();
  expect(p.series.map(s => s.parts[0].type)).toEqual(['spline', 'points']);
  const pts = seriesDataPoints(p, p.series[1].id);
  expect(pts).toHaveLength(10);
  for (const [k, q] of pts.entries()) {
    const x = 0.5 + k;
    expect(q.x).toBeCloseTo(x, 1);
    expect(Math.abs(q.y - (6 + 3.6 * x + (x % 2 ? 1.5 : -1.5)))).toBeLessThan(0.15);
  }
});
