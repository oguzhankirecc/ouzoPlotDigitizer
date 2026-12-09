import { createColorHandler, type ColorRequest } from './colorProtocol';

interface WorkerScope {
  onmessage: ((e: MessageEvent<ColorRequest>) => void) | null;
  postMessage(message: unknown, transfer: Transferable[]): void;
}

const scope = self as unknown as WorkerScope;
const handle = createColorHandler();

scope.onmessage = e => {
  const res = handle(e.data);
  if (res) scope.postMessage(res, res.type === 'mask' && res.mask ? [res.mask.buffer] : []);
};
