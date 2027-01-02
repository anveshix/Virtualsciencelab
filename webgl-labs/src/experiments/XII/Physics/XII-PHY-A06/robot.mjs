/**
 * A student for the verifier and the probe: works the sonometer on the mains the way the sheet says. The wire goes through the transformer, the magnet goes at the middle, the current is set,
 * and for each load the pulley is tapped, the bridge is brought up to the place from below until the rider is thrown, then from above, and the length is recorded at the middle. Options make it
 * careless in one way at a time.
 */
import { useSonometerMains as store, reseed } from './engine/useSonometerMains.js';
import * as S from '../../../../shared/sonometer/physics.js';
import { sonoRobot } from '../../../../shared/sonometer/robotKit.mjs';

const kit = sonoRobot(store);
export const { get } = kit;
export { reseed, S };
export const MULTIPLIER = { permanentMagnet: 1, electromagnet: 2 };
/** The frequency the wire is being driven at now, Hz. */
export const drivenHz = () => MULTIPLIER[get().driver] * (get().hidden.mainsMean + get().mains.dev);
export const resonantSpan = (n = 1) => kit.resonantSpan(null, n, drivenHz());
export const sweep = (dir, o = {}) => kit.sweep(dir, { strike: false, l0: resonantSpan(o.n ?? 1), ...o });
export const LOADS = { brass: [0, 1, 2, 3], steel: [0, 1, 3, 5, 7, 11] };

export function careful({
  wire = 'brass', driver = 'permanentMagnet', loads = null, mult = null, count = 'both', amps = 1, magnetX = 0.5, oil = true, tap = true, both = true, fresh = true, eye = 'each', source = 'transformer',
  n = 1, riderAt = 0.5, record = true, start = 0.9, on = true,
} = {}) {
  if (fresh) get().setWire(wire); get().setSpeed(1); get().setDriver(driver); get().setSource(source); get().setAmps(amps); get().setMagnet(magnetX); get().setCount(count); get().setMult(mult ?? MULTIPLIER[driver]);
  if (oil) get().oil(); get().setEye(eye); if (on) get().switchOn();
  for (const nW of loads ?? LOADS[wire]) {
    get().setLoad(nW); if (tap) get().tap();
    const lo = sweep(+1, { from: start, n, riderAt }); let at = lo;
    if (both) { const hi = sweep(-1, { from: start, n, riderAt }); at = (lo + hi) / 2; get().setSpan(at); }
    if (record) get().record();
  }
  return get().analysis;
}
