import { matchMask, type Rgb, type RgbaImage } from '../core/color';

export type ColorRequest =
  | { type: 'image'; image: RgbaImage }
  | { type: 'mask'; id: number; color: Rgb; tolerance: number };
export type ColorResponse = { type: 'mask'; id: number; mask: Uint8Array | null; count: number };

/** The worker's logic without the worker: keeps the image and answers mask requests. */
export function createColorHandler(): (req: ColorRequest) => ColorResponse | null {
  let image: RgbaImage | null = null;
  return req => {
    if (req.type === 'image') { image = req.image; return null; }
    if (!image) return { type: 'mask', id: req.id, mask: null, count: 0 };
    const { mask, count } = matchMask(image, req.color, req.tolerance);
    return { type: 'mask', id: req.id, mask, count };
  };
}
