import type { Rgb, RgbaImage } from '../core/color';

/** 200×200 white image with a 3 px red horizontal line on rows 99–101 (centre line y = 100.5). */
export function redLineImage(): RgbaImage {
  const w = 200, h = 200;
  const data = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let j = 99; j <= 101; j++) for (let i = 0; i < w; i++) data.set([255, 0, 0, 255], (j * w + i) * 4);
  return { width: w, height: h, data };
}

export function fill(img: RgbaImage, i0: number, j0: number, i1: number, j1: number, c: Rgb): void {
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) img.data.set([...c, 255], (j * img.width + i) * 4);
}
