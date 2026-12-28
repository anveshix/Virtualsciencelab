/**
 * robot.mjs — a student at the XII-PHY-A05 bench, working the store the interface drives: wiring the test circuit, noting the rest of the three needles, making the shunt (or the series
 * resistance) from their own G and k, comparing the converted meter with the standard one at a number of places along the range, and trimming what they made to agree. The verifier
 * uses it to hold the bench to the numbers a careful student should get, and then to make each mistake on purpose. (Not shipped to the browser.)
 */
import { useConversion as S } from './engine/useConversion.js';
import { plan, SPOOLS } from './engine/conversion.js';
import { RB } from '../../../../shared/galv/galvKit.js';

export const get = () => S.getState();

/** Ammeter test: cell, K1, the protective resistor, the rheostat (A to the slider), the standard ammeter and the galvanometer, the shunt board across the galvanometer. */
export const AM_LEADS = [['cell.+', 'k1.1'], ['k1.2', 'pr.A'], ['pr.B', 'rh.A'], ['rh.C', 'sa.+'], ['sa.-', 'g.+'], ['g.-', 'cell.-'], ['sw.A', 'g.+'], ['sw.B', 'g.-']];
/** Voltmeter test: the rheostat as a potential divider, the standard voltmeter and the box with the galvanometer across the slider and the end B. */
export const VM_LEADS = [['cell.+', 'k1.1'], ['k1.2', 'rh.A'], ['rh.B', 'cell.-'], ['rh.C', 'sv.+'], ['sv.-', 'cell.-'], ['rh.C', 'rb.A'], ['rb.B', 'g.+'], ['g.-', 'cell.-']];
export const stdOf = (mode) => (mode === 'ammeter' ? 'sa' : 'sv');

export const settle = (sec = 5) => get().advance(sec);
export const rewire = (leads) => { get().clearLeads(); for (const [a, b] of leads) get().connect(a, b); };
/** The box turned to `v` (the largest decade first). */
export function setBox(v) { let left = Math.max(0, v); RB.decades.forEach((c, k) => { const d = Math.max(0, Math.min(9, Math.floor(left / c + 1e-9))); left -= d * c; get().setDial('rb', k, d); }); }
/** Wait for the needles, tap both cases, wait a moment. */
export function look(mode = get().mode) { settle(6); get().tapMeter('g'); get().tapMeter(stdOf(mode)); settle(0.4); }
/** The rest of all three needles, the plug out. */
export function rest(n = 2) { get().setK1(false); settle(4); for (let i = 0; i < n; i += 1) get().readZeros(); }

/** The rheostat slider that gives `want` (amps in the ammeter circuit; volts across the standard voltmeter in the divider): bisect. Both fall as the slider goes from A to B. */
export function aim(mode, want) {
  const read = () => (mode === 'ammeter' ? get().sol.src : Math.abs(get().sol.cur['sv:R']) * 3000);   // the standard voltmeter: 1000 Ω a volt on its 3 V range
  let lo = 0; let hi = 1;
  for (let i = 0; i < 18; i += 1) { const x = (lo + hi) / 2; get().setSlider(x); if (read() > want) lo = x; else hi = x; }
  return get().p.rh.x;
}
/** Pairs of readings at `fractions` of `reach` (amps or volts), the plug in. */
export function compare(mode, reach, fractions = [0.25, 0.5, 0.75, 1]) {
  get().setK1(true);
  for (const f of fractions) { aim(mode, f * reach); look(mode); get().readPair(); }
  get().setSlider(1);
}

/**
 * The sheet: wire, note the rest, work out the shunt (or R) from the G and k on the sliders and make it, compare, then trim what was made by the ratio that the comparison shows and
 * compare again. Returns the two analyses and the plan.
 */
export function careful({ gal = 0, cellK = 0, mode = 'ammeter', target = mode === 'ammeter' ? 1 : 3, spool = 'm122', reach, G, k, trim = true, points } = {}) {
  get().reset(); get().clearRows(); get().setSpeed(1);
  if (gal) get().setGalvo(gal); if (cellK) get().setCell(cellK);
  get().setMode(mode); get().setTarget(target); if (G) get().setG(G); if (k) get().setK(k);
  rewire(mode === 'ammeter' ? AM_LEADS : VM_LEADS); rest();
  const s = get(); const p = plan({ mode, target, G: s.gIn, kuA: s.kIn });
  const make = (need) => (mode === 'ammeter' ? get().setShuntCm(Math.round(((need / SPOOLS[spool].perM) * 100) * 10) / 10) : setBox(Math.round(need)));
  if (mode === 'ammeter') get().setSpool(spool);
  make(p.need);
  const r = reach ?? (mode === 'ammeter' ? Math.min(0.9 * target, 0.88) : Math.min(0.92 * target, 2.0));
  compare(mode, r, points);
  const a1 = get().analysis;
  let a2 = null;
  if (trim && a1.best) {
    const rho = a1.best.slope;
    if (mode === 'ammeter') get().setShuntCm(Math.round((get().p.sw.cm - (rho - 1) * (p.need / SPOOLS[spool].perM) * 100) * 10) / 10);
    else setBox(Math.round((p.need + s.gIn) * rho - s.gIn));
    compare(mode, r, points); a2 = get().analysis;
  }
  get().setK1(false); return { p, a1, a2 };
}
