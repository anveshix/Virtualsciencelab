/**
 * robot.mjs — a student at the XII-PHY-ACT-A3 bench, working the store the interface drives. The verifier uses it to hold the bench to what a careful student should get, and then to
 * make each mistake the sheet warns about on purpose. (Not shipped to the browser: only the verifier and the probe import it.)
 */
import { useHousehold as S } from './engine/useHousehold.js';
import { AM, VM, LAMPS, truthOf } from './engine/house.js';

export const get = () => S.getState();
export const settle = (sec = 3) => get().advance(sec);

/** A fresh table: a new bench, nothing written down, time at ×1. */
export function fresh() { get().clearNotebook(); get().reset(); get().setSpeed(1); }

/** The leads of a household circuit: a fuse, three switches, three lamps on their bars, with the ammeter in the main line. `sw` and `fuse` say which conductor each is in. */
export function leadsOf({ sw = 'live', fuse = 'live', lamps = [1, 2, 3], earth = false, heater = false, am = 'main' } = {}) {
  const P = []; const live = sw === 'live'; const L = [];
  /* supply → ammeter → (fuse) → live bar */
  const amIn = am === 'main';
  const lineL = fuse === 'live' ? ['fu.1', 'fu.2'] : null;
  let at = 'mains.L';
  if (amIn) { L.push([at, 'am.+']); at = 'am.-'; }
  if (lineL) { L.push([at, lineL[0]]); at = lineL[1]; }
  L.push([at, 'bl.1']);
  let back = 'mains.N';
  if (fuse === 'neutral') { L.push(['mains.N', 'fu.1'], ['fu.2', 'bn.6']); } else L.push(['bn.6', 'mains.N']);
  for (const k of lamps) {
    const bl = `bl.${k + 1}`; const bn = `bn.${k}`;
    if (live) L.push([bl, `s${k}.1`], [`s${k}.2`, `l${k}.1`], [`l${k}.2`, bn]);
    else L.push([bl, `l${k}.1`], [`l${k}.2`, `s${k}.1`], [`s${k}.2`, bn]);
  }
  if (heater) { L.push(['bl.5', 'ht.1'], ['bn.4', 'ht.2']); if (earth) L.push(['mains.E', 'ht.m']); }
  void P; void back;
  return L;
}

/** Fix those leads, with every switch off. */
export function wire(leads) {
  get().reset(); get().setSpeed(1); get().clearLeads();
  for (const [a, b] of leads) get().connect(a, b);
  return get().leads.length;
}
export const build = (o = {}) => wire(leadsOf(o));
/** The voltmeter across a lamp (or any two posts). */
export function vmAcross(a, b) { get().connect('vm.+', a); get().connect('vm.-', b); }
export const vmLamp = (k) => vmAcross(`l${k}.1`, `l${k}.2`);
export function vmOff() { for (const l of get().leads.filter((x) => x.a.startsWith('vm.') || x.b.startsWith('vm.'))) get().disconnect(l.id); }

export const allOff = () => { for (const k of [1, 2, 3]) get().setSwitch(`s${k}`, false); get().setHeaterOn(false); };
export const only = (...ks) => { allOff(); for (const k of ks) get().setSwitch(`s${k}`, true); };
export const bulbs = (w) => [1, 2, 3].forEach((k, i) => get().setWatts(`l${k}`, Array.isArray(w) ? w[i] : w));

/** The smallest range with room to spare over what is about to be read. */
export const rangeFor = (def, x, margin = 1.15) => { const k = def.ranges.findIndex((r) => r.fs >= margin * x); return k < 0 ? def.ranges.length - 1 : k; };
export const bigRanges = () => { get().setAmRange(2); get().setVmRange(2); };

/** The needles' places with nothing flowing, on every range of both meters: the zero errors, written down. */
export function noteZeros() {
  allOff(); settle(2);
  for (let k = 0; k < 3; k += 1) { get().setAmRange(k); get().setVmRange(k); settle(1.5); get().readZeros(); }
}

/** One reading: the ranges that give a good deflection, the needles settled, recorded. */
export function take({ hold = 3.5, eye = 'centre', ranges = true } = {}) {
  get().setEye(eye);
  if (ranges) { const t = truthOf(get()); get().setAmRange(rangeFor(AM, t.I)); get().setVmRange(rangeFor(VM, t.V)); }
  settle(hold); get().readMeters();
  return get().rows.at(-1);
}

/** The notebook of a careful student: zeros noted, each lamp alone (the voltmeter across it), then two, then all three; returns the analysis. */
export function careful({ lamps = [1, 2, 3], zeros = true, order = [[1], [2], [3], [1, 2], [1, 2, 3]] } = {}) {
  if (zeros && !get().zeroRows.length) { build({ lamps }); noteZeros(); }
  build({ lamps }); get().setWatts('l1', 1); settle(0.1);
  for (const ks of order) {
    only(...ks); settle(0.5);
    for (const k of ks.length === 1 ? ks : [ks[0]]) { vmOff(); vmLamp(k); take(); }
  }
  return get().analysis;
}
export { LAMPS };
