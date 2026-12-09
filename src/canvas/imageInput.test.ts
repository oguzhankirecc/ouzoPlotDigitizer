import { fakeDataTransfer } from '../test/dataTransfer';
import { firstImageFile, ImageInputError, readImageFile, readPixels } from './imageInput';

test('firstImageFile görseli seçer, metni atlar', () => {
  const dt = fakeDataTransfer({ files: [new File(['x'], 'a.txt', { type: 'text/plain' }), new File(['x'], 'b.png', { type: 'image/png' })] });
  expect(firstImageFile(dt)?.name).toBe('b.png');
  expect(firstImageFile(null)).toBeNull();
  expect(firstImageFile(fakeDataTransfer({ text: 'merhaba' }))).toBeNull();
});

test('readImageFile data URL döner', async () => {
  const img = await readImageFile(new File([new Uint8Array([137, 80])], 'fig.png', { type: 'image/png' }));
  expect(img.name).toBe('fig.png');
  expect(img.dataUrl.startsWith('data:image/png;base64,')).toBe(true);
});

test('görsel olmayan dosya → ImageInputError', async () => {
  await expect(readImageFile(new File(['x'], 'a.pdf', { type: 'application/pdf' }))).rejects.toThrow(ImageInputError);
});

test('readPixels: piksel okunamazsa null', () => {
  expect(readPixels({ width: 2, height: 2, source: {} as CanvasImageSource })).toBeNull();
});
