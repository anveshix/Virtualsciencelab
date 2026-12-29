/**
 * A student for the verifier and the probe: works the sonometer the way the sheet says. For each fork: strike it on the rubber pad, press it on the box, bring the bridge up to the
 * place from below until the rider is thrown, then again from above, and record the length at the middle. It uses the real store (physics solved every frame), with bench time moved by
 * `advance`; to know where to start looking it uses the true resonant length (a student would sweep the whole bed). Options make it careless in one way at a time.
 */
import { useSonometer as store, reseed } from './engine/useSonometer.js';
import * as S from '../../../../shared/sonometer/physics.js';
import { sonoRobot } from '../../../../shared/sonometer/robotKit.mjs';

const kit = sonoRobot(store);
export const { get, resonantSpan, sweep } = kit;
export { reseed };
export const FORK_SET = S.FORK_IDS;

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
