/**
 * A student for the verifier and the probe: works the sonometer the way the sheet says. For each fork: strike it on the rubber pad, press it on the box, bring the bridge up to the
 * place from below until the rider is thrown, then again from above, and record the length at the middle. It uses the real store (physics solved every frame), with bench time moved by
 * `advance`; to know where to start looking it uses the true resonant length (a student would sweep the whole bed). Options make it careless in one way at a time.
 */
import { useSonometer as store, reseed } from './engine/useSonometer.js';
import * as S from '../../../../shared/sonometer/physics.js';

export const get = () => store.getState();
export { reseed };
export const FORK_SET = S.FORK_IDS;

/** The true span (cm) at which the wire now resonates in mode n with the fork `id`. */
export function resonantSpan(id = get().forkId, n = 1) {
  const s = get(); const ph = s.truth(); const fd = S.FORKS[id] * (1 + s.hidden.forkErr[id]);
  return (S.resonantL(ph.P, n, fd, ph.T, ph.mu) - s.hidden.edgeL - s.hidden.edgeR) * 100;
}
/** Bring the bridge up to the resonance from one side, 0.5 mm at a time, with the fork ringing, until the rider goes; returns the span (cm) where it went, or NaN. */
export function sweep(dir, { from = 0.6, stepMm = 0.5, dwell = 0.3, n = 1, riderAt = 0.5 } = {}) {
  const s = get(); const l0 = resonantSpan(s.forkId, n);
  s.centreRider(); get().setRider(riderAt); s.strikeFork(); get().setSpan(l0 - dir * from);
  for (let i = 0; i < 90; i += 1) {
    get().advance(dwell); if (get().riderState === 'thrown') return get().span * 100;
    get().nudgeSpan(dir * stepMm);
  }
  return NaN;
}

export function careful({
  wire = 'steel', forks = FORK_SET, nW = 1, oil = true, tap = true, both = true, surface = 'pad', fresh = true, eye = 'each', n = 1, riderAt = 0.5, record = true,
} = {}) {
  if (fresh) get().setWire(wire); get().setSpeed(1); get().setLoad(nW); if (oil) get().oil(); if (tap) get().tap(); get().setEye(eye); get().setSurface(surface);
  for (const id of forks) {
    get().setFork(id);
    const lo = sweep(+1, { from: 0.9, n, riderAt }); let at = lo;
    if (both) { const hi = sweep(-1, { from: 0.9, n, riderAt }); at = (lo + hi) / 2; get().setSpan(at); }
    if (record) get().record();
  }
  return get().analysis;
}
