/**
 * A student for the verifier and the probe: works the sonometer the way the sheet says for the law of tension. One fork; for each load: tap the pulley, strike the fork on the pad, bring
 * the bridge up to the place from below until the rider is thrown, then from above, and record the length at the middle. Options make it careless in one way at a time.
 */
import { useSonometerTension as store, reseed } from './engine/useSonometerTension.js';
import * as S from '../../../../shared/sonometer/physics.js';
import { sonoRobot } from '../../../../shared/sonometer/robotKit.mjs';

const kit = sonoRobot(store);
export const { get, resonantSpan, sweep } = kit;
export { reseed };
export const LOADS = [0, 1, 3, 5, 8, 11, 15];                    // weights on the hanger: 0.5, 1, 2, 3, 4.5, 6 and 8 kg with the hanger

export function careful({
  wire = 'steel', fork = 'f256', loads = LOADS, count = 'both', oil = true, tap = true, both = true, surface = 'pad', fresh = true, eye = 'each', n = 1, riderAt = 0.5, record = true, start = 0.9,
} = {}) {
  if (fresh) get().setWire(wire); get().setSpeed(1); get().setFork(fork); get().setCount(count); if (oil) get().oil(); get().setEye(eye); get().setSurface(surface);
  for (const nW of loads) {
    get().setLoad(nW); if (tap) get().tap();
    const lo = sweep(+1, { from: start, n, riderAt }); let at = lo;
    if (both) { const hi = sweep(-1, { from: start, n, riderAt }); at = (lo + hi) / 2; get().setSpan(at); }
    if (record) get().record();
  }
  return get().analysis;
}
export { S };
