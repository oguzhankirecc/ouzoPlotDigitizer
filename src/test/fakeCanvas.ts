export type FakeContext = CanvasRenderingContext2D & {
  calls: Array<[string, ...unknown[]]>;
  props: Record<string, unknown>;
};

/** A 2D context that records method calls and property writes. */
export function createFakeContext(): FakeContext {
  const calls: Array<[string, ...unknown[]]> = [];
  const props: Record<string, unknown> = {};
  const target = { calls, props } as Record<string, unknown>;
  return new Proxy(target, {
    get(t, key: string) {
      if (key in t) return t[key];
      if (key in props) return props[key];
      return (...args: unknown[]) => { calls.push([key, ...args]); };
    },
    set(_t, key: string, value) {
      props[key] = value;
      return true;
    },
  }) as unknown as FakeContext;
}
