/** A careful student: work the pair out, seat it, focus the window through the colours, read the rule, record. Self-contained for the probe. */

/** Slide the card over its travel and stop in the middle of the stretch where the picture is sharpest (all three colours together). */
export function focus(s, a) {
  const o = a?.[0] ?? {}; const lo = o.lo ?? 2; const hi = o.hi ?? 90; const sig = []; let best = Infinity;
  for (let v = lo; v <= hi; v += 0.05) { const { V } = s.sees({ v: +v.toFixed(2) }); const g = V.real ? V.mean : Infinity; sig.push([v, g]); if (g < best) best = g; }
  if (!Number.isFinite(best)) return null;
  const okay = sig.filter(([, g]) => g <= best + 0.004).map(([v]) => v);
  return +((okay[0] + okay[okay.length - 1]) / 2).toFixed(2);
}
/** Which pair from the shelf has marked powers that add closest to 1/F? (the student's arithmetic) */
export const MARKS = { c10: 10, c15: 15, c20: 20, c30: 30, d20: -20, d30: -30 };
export function pick(target, gap = 0) {
  let best = null;
  for (const a of Object.keys(MARKS)) for (const b of Object.keys(MARKS)) { const P = 100 / MARKS[a] + 100 / MARKS[b] - (gap / 100) * (100 / MARKS[a]) * (100 / MARKS[b]) * 0; if (P <= 0) continue; const e = Math.abs(100 / P - target) / target; if (!best || e < best.e) best = { a, b, e }; }
  return best;
}
export function take(get, { a, b, gap = 0, object = 'window', ruler = 0.1, seat = true, eye = 'centre' }) {
  const s = get(); s.setA(a); get().setB(b); get().setGap(gap); get().setObject(object); get().setRuler(ruler); get().setEye(eye);
  if (seat) get().seat();
  const v = focus(get(), null); if (v === null) return get().record();
  get().setV(v); get().readIt(); return get().record();
}
