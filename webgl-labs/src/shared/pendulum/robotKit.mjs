/**
 * robotKit.mjs — the hands of a scripted student at a pendulum bench, for the verifiers and probes of every pendulum lab: through the store's actions only, never its hidden state.
 * `makeRobot(get)` takes the lab's `() => store.getState()`.
 */
import { mulberry32, gaussian } from '../numerics.js';
import { ALL_BOBS } from './physics.js';

export const rad = (deg) => (deg * Math.PI) / 180;

export function makeRobot(get) {
  /** The zero error of the callipers a few times, then the bob that hangs at a few turns. */
  function measureBob({ zeros = 3, turns = [0, 60, 120], eye = 'centre' } = {}) {
    get().setEye(eye);
    get().setHold('none'); get().setJaws(0); for (let k = 0; k < zeros; k += 1) get().recordCal();
    get().setHold('bob'); for (const d of turns) { get().turnBob(d); get().setJaws(0); get().recordCal(); }
    get().setHold('none');
  }

  /** Time `N` swings at the length that is set and write it down. Returns the row. */
  function timeRun({ N = 20, pullDeg = 8, settle = 3, style = 'gentle', miscount = 0, startHeld = false, reaction = null, rngSeed = 5, record = true } = {}) {
    const rr = mulberry32(rngSeed); const delay = () => (reaction ? Math.max(0, (reaction.mean ?? 0) + (reaction.sd ?? 0) * gaussian(rr)) * (get().speed || 1) : 0);
    get().catchBob(); get().tallyReset(); get().watchReset(); get().setStyle(style);
    const L = (get().noted?.ell ?? get().ell()) + ALL_BOBS[get().bobId].dMm / 2000; const cm = L * Math.sin(rad(pullDeg)) * 100;
    get().pullAside(cm);
    if (startHeld) { get().watchStart(); get().advance(1.5); }
    get().release();
    const T = 2 * Math.PI * Math.sqrt(L / 9.8);
    get().advance(settle * T);
    if (!startHeld) {
      get().waitCross(3 * T); if (reaction) get().advance(delay()); get().watchStart();
    }
    for (let k = 0; k < N; k += 1) {
      if (!get().waitCross(3 * T)) break;
      get().tallyUp();
    }
    if (reaction) get().advance(delay());
    get().watchStop();
    if (miscount) { get().tallyReset(); for (let k = 0; k < N + miscount; k += 1) get().tallyUp(); }
    if (record) get().recordRun();
    return get().rows.at(-1);
  }

  return { measureBob, timeRun };
}
