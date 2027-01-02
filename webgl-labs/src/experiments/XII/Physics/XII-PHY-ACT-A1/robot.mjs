/**
 * robot.mjs — a student at the XII-PHY-ACT-A1 bench, working the store the interface drives. The verifier uses it to hold the bench to what a careful student should get, and then to
 * make each mistake the sheet warns about on purpose. (Not shipped to the browser: only the verifier and the probe import it.)
 */
import { useInductor as S } from './engine/useInductor.js';
import { DIAGRAMS, AM, VM, truthOf } from './engine/coilbench.js';

export const get = () => S.getState();
export const settle = (sec = 4) => get().advance(sec);

/** A fresh table: a new bench, nothing written down, time at ×1. */
export function fresh() { get().clearNotebook(); get().reset(); get().setSpeed(1); }

/** The circuit of the sheet for a supply, with the plug out. */
export function wireUp(supply = 'dc', { rheostat = false, across = 'coil' } = {}) {
  get().reset(); get().setSpeed(1); get().setKey(false); get().clearLeads();
  for (const [a, b] of DIAGRAMS[supply + (rheostat ? '+' : '') + (across === 'coil' ? '' : '~')]) get().connect(a, b);
  return get().leads.length;
}

/** The smallest range with room to spare over what is about to be read. */
export const rangeFor = (def, x, margin = 1.15) => { const k = def.ranges.findIndex((r) => r.fs >= margin * x); return k < 0 ? def.ranges.length - 1 : k; };

/** The needles' places with nothing flowing, on every range of both meters: the zero errors, written down. */
export function noteZeros() {
  get().setKey(false); settle(2);
  for (let k = 0; k < 3; k += 1) { get().setAmRange(k); get().setVmRange(k); settle(1.5); get().readZeros(); }
}

/** The coil on the board: which, what core, how far in. */
export function setCoil(which, core = 'air', x = core === 'air' ? 0 : 1) { get().setCoil(which); get().setCore(core); get().setCoreX(x); }

/** One reading as the sheet says: set the tap, plug in, wait for the needles, choose the ranges that give a good deflection, wait again, record, plug out. */
export function take({ supply = 'dc', tap = 2, f = 0, hold = 3.5, eye = 'centre', keyOut = true, ranges = true } = {}) {
  const g = get(); g.setEye(eye);
  if (supply === 'dc') g.setDcTap(tap); else { g.setAcTap(tap); g.setAcFreq(f); }
  g.setKey(true); settle(1.5);
  if (ranges) { const t = truthOf(get()); get().setAmRange(rangeFor(AM, t.Iam)); get().setVmRange(rangeFor(VM, t.Vvm)); }
  settle(hold); get().readMeters();
  if (keyOut) { if (supply === 'dc') get().setDcTap(0); get().setKey(false); settle(1.5); }              // turn the supply right down before opening a circuit with a coil in it
  return get().rows.at(-1);
}

/** The largest range on each meter, for when the current is not known yet: a needle pinned on a range too small is bent and a meter given ten times its full scale is burnt. */
export const bigRanges = () => { get().setAmRange(2); get().setVmRange(2); };
export const DC_TAPS = [1, 2, 3, 4]; export const AC_TAPS = [1, 2, 3, 4];
/** The notebook of a careful student for one coil and core: direct readings (if `dc`) and alternating ones at the mains frequency (or `f`), zeros noted first. */
export function careful({ coil = 'medium', core = 'air', dc = true, ac = true, f = 0, zeros = true, dcTaps = DC_TAPS, acTaps = AC_TAPS, across = 'coil' } = {}) {
  if (zeros && !get().zeroRows.length) noteZeros();
  if (dc) { wireUp('dc', { across }); setCoil(coil, core); for (const tap of dcTaps) take({ supply: 'dc', tap }); }
  if (ac) { wireUp('ac', { across }); setCoil(coil, core); for (const tap of acTaps) take({ supply: 'ac', tap, f }); }
  return get().analysis;
}
