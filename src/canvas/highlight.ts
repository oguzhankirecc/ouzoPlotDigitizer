/** Colour of pixels matching the picked line colour, drawn over the image. */
export const HIGHLIGHT: [number, number, number, number] = [0, 190, 255, 153];

/** RGBA pixels: `rgba` where the mask is set, transparent elsewhere. */
export function maskToRgba(mask: Uint8Array, rgba: [number, number, number, number]): Uint8ClampedArray {
  const out = new Uint8ClampedArray(mask.length * 4);
  for (let k = 0; k < mask.length; k++) if (mask[k]) out.set(rgba, k * 4);
  return out;
}

/** An image-sized canvas showing the mask in HIGHLIGHT, or null when the browser cannot make one. */
export function maskToCanvas(mask: Uint8Array, width: number, height: number): HTMLCanvasElement | null {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx || typeof ImageData === 'undefined') return null;
    ctx.putImageData(new ImageData(maskToRgba(mask, HIGHLIGHT) as Uint8ClampedArray<ArrayBuffer>, width, height), 0, 0);
    return canvas;
  } catch {
    return null;
  }
}
