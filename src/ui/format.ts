/** A data value for display: 6 significant digits, no trailing zeros, never "-0". */
export function formatValue(v: number): string {
  const r = Number(v.toPrecision(6));
  return r === 0 ? '0' : String(r);
}
