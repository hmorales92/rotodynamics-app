/** Format a magnitude with a sensible number of decimals for display. */
export function fmt(n: number | null | undefined, decimals?: number): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  if (decimals !== undefined) return n.toFixed(decimals);
  const a = Math.abs(n);
  if (a === 0) return "0";
  if (a >= 1e6 || a < 1e-3) return n.toExponential(3);
  if (a >= 1000) return n.toFixed(1);
  if (a >= 100) return n.toFixed(2);
  if (a >= 10) return n.toFixed(3);
  return n.toFixed(4);
}

/** Smallest "nice" number (1, 2, 2.5, 5 × 10^n) that is >= x. */
export function niceCeil(x: number): number {
  if (!(x > 0)) return 1;
  const exp = Math.floor(Math.log10(x));
  const base = 10 ** exp;
  const f = x / base;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nice * base;
}
