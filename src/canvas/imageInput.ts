import type { ProjectImage } from '../core/types';
import type { RgbaImage } from '../core/color';

export class ImageInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImageInputError';
  }
}

export interface DecodedImage { width: number; height: number; source: CanvasImageSource }

const isImage = (f: File | null | undefined): f is File => !!f && f.type.startsWith('image/');

/** First image file in a paste or drop payload, or null. */
export function firstImageFile(dt: DataTransfer | null): File | null {
  if (!dt) return null;
  for (const f of Array.from(dt.files ?? [])) if (isImage(f)) return f;
  for (const item of Array.from(dt.items ?? [])) {
    if (item.kind === 'file' && item.type.startsWith('image/')) {
      const f = item.getAsFile();
      if (isImage(f)) return f;
    }
  }
  return null;
}

export function readImageFile(file: File): Promise<ProjectImage> {
  if (!file.type.startsWith('image/')) return Promise.reject(new ImageInputError(`${file.name} is not an image`));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, dataUrl: String(reader.result) });
    reader.onerror = () => reject(new ImageInputError(`could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export async function decodeImage(dataUrl: string): Promise<DecodedImage> {
  const img = new Image();
  img.src = dataUrl;
  try {
    await img.decode();
  } catch {
    throw new ImageInputError('the image could not be decoded');
  }
  if (!img.naturalWidth || !img.naturalHeight) throw new ImageInputError('the image is empty');
  return { width: img.naturalWidth, height: img.naturalHeight, source: img };
}

/** The image's RGBA pixels over white (so transparency reads as paper), or null when they cannot be read. */
export function readPixels(d: DecodedImage): RgbaImage | null {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = d.width;
    canvas.height = d.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, d.width, d.height);
    ctx.drawImage(d.source, 0, 0);
    const data = ctx.getImageData(0, 0, d.width, d.height)?.data;
    if (!data || data.length !== d.width * d.height * 4) return null;
    return { width: d.width, height: d.height, data };
  } catch {
    return null;
  }
}
