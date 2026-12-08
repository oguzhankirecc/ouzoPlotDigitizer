/** Minimal DataTransfer stand-in (jsdom has none). */
export function fakeDataTransfer(opts: { files?: File[]; text?: string } = {}): DataTransfer {
  const files = opts.files ?? [];
  const items = files.map(f => ({ kind: 'file', type: f.type, getAsFile: () => f }));
  if (opts.text !== undefined) items.push({ kind: 'string', type: 'text/plain', getAsFile: () => null as unknown as File });
  return {
    files: Object.assign([...files], { item: (i: number) => files[i] ?? null }),
    items: Object.assign(items, { length: items.length }),
    types: [...(files.length ? ['Files'] : []), ...(opts.text !== undefined ? ['text/plain'] : [])],
    getData: (t: string) => (t === 'text/plain' ? opts.text ?? '' : ''),
  } as unknown as DataTransfer;
}
