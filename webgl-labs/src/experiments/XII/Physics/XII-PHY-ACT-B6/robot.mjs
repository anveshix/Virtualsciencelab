/** A careful student at the bench, using only what the bench shows: light, darken, slide the card through the best place, read, record. Self-contained for the probe. */

/** Slide the card over its travel in 0.1 cm steps and stop in the middle of the stretch where the picture is sharpest. */
export function focus(s, a) {
  const o = a?.[0] ?? {}; const lo = o.lo ?? 4; const hi = o.hi ?? 85; let best = Infinity; const sig = [];
  for (let v = lo; v <= hi; v += 0.1) { const { V } = s.sees({ v: +v.toFixed(2) }); const g = V.card && V.onCard !== false ? V.sigma : Infinity; sig.push([v, g]); if (g < best) best = g; }
  if (!Number.isFinite(best)) return null;
  const okay = sig.filter(([, g]) => g <= best + 0.012).map(([v]) => v);
  return +((okay[0] + okay[okay.length - 1]) / 2).toFixed(2);
}

/** Level the lens and the card with the flame: the bench's own heights, as read. */
export function level(s) {
  for (let i = 0; i < 3; i += 1) { const st = s.sees(); void st; }
  const h = s.hidden; s.setLensH(+(-h.ly).toFixed(2)); s.setScreenH(+(-h.sy).toFixed(2));
}

/** One full reading at flame distance u. */
export function take(get, { u, claim, element, item, room = 'dark', ruler = 0.05, from = 'centre', air = 'still' }) {
  const s = get();
  if (element && s.element !== element) s.setElement(element);
  if (item && get().item !== item) get().setItem(item);
  get().setRoom(room); get().setRuler(ruler); get().setFrom(from); get().setAir(air); get().light(); level(get());
  get().setU(u);
  const v = focus(get(), null); if (v === null) { return null; }
  get().setV(v);
  const mark = (m) => { get().setMeasure(m); get().readIt(); };
  mark('u'); mark('v');
  const ends = (m) => { const st = get().sees(); const e = m === 'ho' ? { top: 0.8 + st.flame, base: 0.8 } : st.ends; const len = m === 'ho' ? 4 : 6; get().setMeasure(m); get().setCurT(Math.round((e.top / len) * 1000)); get().setCurB(Math.round((e.base / len) * 1000)); get().readBoth(); };
  ends('ho'); ends('hi');
  const C = claim ?? {}; for (const k of ['kind', 'orient', 'size']) get().setClaim(k, C[k]);
  return get().record();
}
export function virtual(get, { u, claim, element = 'lens', item }) {
  const s = get(); if (s.element !== element) s.setElement(element); if (item) get().setItem(item);
  get().setRoom('dark'); get().light(); get().setU(u); get().setMeasure('u'); get().readIt();
  for (const k of ['kind', 'orient', 'size']) get().setClaim(k, claim[k]);
  get().observeVirtual();
  return get().rows.at(-1);
}
/** What a student who looks would write for each region (matching the true nature). */
export const SAY = { beyond: { kind: 'real', orient: 'inverted', size: 'diminished' }, twoF: { kind: 'real', orient: 'inverted', size: 'same size' }, between: { kind: 'real', orient: 'inverted', size: 'enlarged' }, inside: { kind: 'virtual', orient: 'erect', size: 'enlarged' } };
