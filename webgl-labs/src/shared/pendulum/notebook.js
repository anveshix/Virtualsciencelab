/**
 * notebook.js — the arithmetic every pendulum notebook shares, pure: means and spreads, the radius of a bob from the student's own callipers readings, and a line that wild points cannot pull.
 */
export const FOUR_PI2 = 4 * Math.PI * Math.PI;
export const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
export const sd = (a) => { if (a.length < 2) return NaN; const m = mean(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)); };
export const median = (a) => { const b = a.slice().sort((x, y) => x - y); const n = b.length; return n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2; };
export const f = (x, dp) => (Number.isFinite(x) ? x.toFixed(dp) : '—');
export const deg = (x) => (x * 180) / Math.PI;

/** The radius of a bob from the callipers: the mean of its diameters less the mean zero error — and what is missing if the notebook lacks either. */
export function radiusOf(dias, zeros, bob) {
  const d = dias.filter((x) => x.bob === bob).map((x) => x.obs);
  const z = zeros.map((x) => x.obs);
  if (!d.length) return { r: null, d: null, zero: z.length ? mean(z) : null, n: 0, hasZero: z.length > 0 };
  const zero = z.length ? mean(z) : 0; const dd = mean(d) - zero;
  return { r: dd / 2000, d: dd, zero: z.length ? mean(z) : null, n: d.length, hasZero: z.length > 0 };
}

/** Theil–Sen line: the median of the slopes between pairs, and the median intercept. It is not pulled by a wild point the way least squares is, so it can say which point is wild. */
export function robustLine(pts) {
  const s = []; for (let i = 0; i < pts.length; i += 1) for (let j = i + 1; j < pts.length; j += 1) if (pts[j][0] !== pts[i][0]) s.push((pts[j][1] - pts[i][1]) / (pts[j][0] - pts[i][0]));
  const a = median(s); return { a, b: median(pts.map((p) => p[1] - a * p[0])) };
}
