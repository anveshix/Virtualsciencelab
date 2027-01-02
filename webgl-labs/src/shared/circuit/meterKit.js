/**
 * meterKit.js — the notebook of an ammeter and a voltmeter read together, for every bench that wants V and I: the two needles at one instant (with what a careful
 * student would notice about them), the zero of each meter with nothing flowing, and what a set of such rows comes to once those zeros are taken off. Pure but for the
 * actions, which are given the store's api.
 *
 *   rows      { id, n, rangeA, rangeV, ia, vd (divisions as read), I, V (SI, as read), ratio, note, ok, eye, …extra, truth: { I, V } }
 *   zeroRows  { id, meter: 'am' | 'vm', range, div, current }
 *
 * `ok` is false when a needle was against a stop or a meter was burnt: such a row is kept (it was written down) and left out of every fit.
 */
import { linearFit } from '../numerics.js';

export const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
export const sd = (a) => (a.length < 2 ? 0 : Math.sqrt(a.reduce((x, y) => x + (y - mean(a)) ** 2, 0) / (a.length - 1)));
/** What one division of a meter's range is worth, in the meter's own unit. */
export const lcOf = (def, range) => def.ranges[range].fs / def.ranges[range].div;

/** The actions of the notebook. `AM` and `VM` are the two definitions (for the scale), `extra(state)` adds a lab's own fields to a row, `renew()` works the analysis out again. */
export function meterActions({ set, get }, { am = 'am', vm = 'vm', AM, VM, extra = () => ({}), noteExtra = () => [], renew, truthOf = null }) {
  return {
    readMeters: () => {
      const s = get(); const a = get().readDial(am); const v = get().readDial(vm); const notes = [];
      if (a.burnt || v.burnt) notes.push('a meter is burnt out');
      if (a.moving || v.moving) notes.push('a needle is still moving');
      if (a.stop === 'high' || v.stop === 'high') notes.push('needle against the right-hand stop');
      if (a.stop === 'low' || v.stop === 'low') notes.push('needle pressing the left-hand stop');
      if (!a.stop && a.div < 0.2 * a.n) notes.push('ammeter under a fifth of its scale');
      if (!v.stop && v.div < 0.2 * v.n) notes.push('voltmeter under a fifth of its scale');
      notes.push(...noteExtra(s));
      const ok = !(a.stop || v.stop || a.burnt || v.burnt);
      const n = s.rows.length + 1;
      const row = {
        id: `${n}`, n, rangeA: a.range, rangeV: v.range, fsA: AM.ranges[a.range].fs, fsV: VM.ranges[v.range].fs, ia: Number(a.div.toFixed(2)), vd: Number(v.div.toFixed(2)),
        stopA: a.stop, stopV: v.stop, burnt: Boolean(a.burnt || v.burnt), I: Number(a.value.toFixed(4)), V: Number(v.value.toFixed(3)), ratio: a.value > 1e-9 ? Number((v.value / a.value).toFixed(2)) : null, note: notes.join('; '), ok, eye: s.eye, ...extra(s),
        truth: truthOf ? truthOf(s) : { I: Math.abs(s.sol.cur[`${am}:R`] ?? 0), V: Math.abs((s.sol.node[`${vm}.+`] ?? 0) - (s.sol.node[`${vm}.-`] ?? 0)) },
      };
      set((st) => ({ rows: [...st.rows, row], acts: st.acts + 1, message: null }));
      renew();
    },
    /** The needle's place with nothing flowing: the zero error of each meter, on the range it is on. */
    readZeros: () => {
      const s = get(); const current = s.sol.src > 1e-6;
      const mk = (meter) => { const r = get().readDial(meter); return { id: `${meter}${s.zeroRows.length + 1}`, meter, range: r.range, div: Number(r.div.toFixed(2)), current }; };
      const rows = [mk(am), mk(vm)];
      set((st) => ({ zeroRows: [...st.zeroRows, ...rows], acts: st.acts + 1, message: null }));
      renew();
    },
    dropRow: () => { if (!get().rows.length) return; set((s) => ({ rows: s.rows.slice(0, -1), acts: s.acts + 1, message: null })); renew(); },
    clearRows: () => { set((s) => ({ rows: [], zeroRows: [], acts: s.acts + 1, message: null })); renew(); },
  };
}

/**
 * The (I, V) points of a notebook with each meter's zero taken off — the mean of the zeros the student noted on that meter and range — and what that says about the
 * notebook: a zero not found, a zero read with current flowing, readings left out, an eye to one side. `meters` names the two meters as they stand in `zeroRows`.
 */
export function correctedPoints(nb, { AM, VM, am = 'am', vm = 'vm' }) {
  const flags = [];
  const zero = (meter, range) => { const z = nb.zeroRows.filter((r) => r.meter === meter && r.range === range); return z.length ? mean(z.map((r) => r.div)) : null; };
  const pts = []; let left = 0; let missing = false; let askew = 0;
  for (const r of nb.rows) {
    if (!r.ok) { left += 1; continue; }
    const za = zero(am, r.rangeA); const zv = zero(vm, r.rangeV);
    if (za === null || zv === null) missing = true;
    if (r.eye && r.eye !== 'centre') askew += 1;
    const I = (r.ia - (za ?? 0)) * lcOf(AM, r.rangeA); const V = (r.vd - (zv ?? 0)) * lcOf(VM, r.rangeV);
    if (I > 0 && V > 0) pts.push({ I, V, row: r });
  }
  if (missing) flags.push('The zero error of a meter was not found for the range used: it is still in these readings.');
  if (nb.zeroRows.some((r) => r.current)) flags.push('A “zero” was read with current flowing: it is not the zero error.');
  if (left) flags.push(`${left} reading${left === 1 ? ' was' : 's were'} left out: a needle was against its stop or a meter was burnt.`);
  if (askew) flags.push(`${askew} reading${askew === 1 ? ' was' : 's were'} read with the eye to one side of the needle: parallax moves it by about half a division.`);
  return { pts, flags, left, missing };
}

/** V against I through the points: the slope (R) with its standard error, the line through the origin's R, the mean of V/I, and how widely the current was varied. */
export function ohmFit(pts) {
  if (!pts.length) return { n: 0, spread: 1, Rmean: NaN, dRmean: NaN, R: NaN, dR: NaN, intercept: NaN, byFit: false };
  const ratios = pts.map((p) => p.V / p.I);
  const spread = Math.max(...pts.map((p) => p.I)) / Math.min(...pts.map((p) => p.I));
  const fit = pts.length >= 3 ? linearFit(pts.map((p) => [p.I, p.V])) : null;
  const byFit = Boolean(fit && fit.slope > 0 && spread > 1.3);
  return {
    n: pts.length, spread, Rmean: mean(ratios), dRmean: pts.length > 1 ? sd(ratios) / Math.sqrt(pts.length) : NaN,
    R: byFit ? fit.slope : mean(ratios), dR: byFit ? fit.seSlope : (pts.length > 1 ? sd(ratios) / Math.sqrt(pts.length) : NaN), intercept: fit ? fit.intercept : NaN, byFit, fit,
  };
}
