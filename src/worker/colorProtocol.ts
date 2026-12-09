import { matchMask, type Rgb, type RgbaImage } from '../core/color';
import { extract, type ExtractOptions, type ExtractResult } from '../core/extract';

export type ColorRequest =
  | { type: 'image'; image: RgbaImage }
  | { type: 'mask'; id: number; color: Rgb; tolerance: number }
  | { type: 'extract'; id: number; options: ExtractOptions };
export type ColorResponse =
  | { type: 'mask'; id: number; mask: Uint8Array | null; count: number }
  | { type: 'extract'; id: number; result: ExtractResult | null };

/** The worker's logic without the worker: keeps the image and answers mask and extract requests. */
export function createColorHandler(): (req: ColorRequest) => ColorResponse | null {
  let image: RgbaImage | null = null;
  return req => {
    if (req.type === 'image') { image = req.image; return null; }
    if (req.type === 'extract') return { type: 'extract', id: req.id, result: image ? extract(image, req.options) : null };
    if (!image) return { type: 'mask', id: req.id, mask: null, count: 0 };
    const { mask, count } = matchMask(image, req.color, req.tolerance);
    return { type: 'mask', id: req.id, mask, count };
  };
}
