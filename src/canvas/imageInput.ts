import type { ProjectImage } from '../core/types';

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
