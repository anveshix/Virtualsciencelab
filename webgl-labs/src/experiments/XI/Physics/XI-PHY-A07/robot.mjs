/**
 * robot.mjs — a scripted student for XI-PHY-A07. It works the bench the way the sheet says, through the store's actions only: it measures the bob with the callipers (the zero first), sets a length,
 * notes it against the rule, draws the bob aside, lets go, waits a few swings, starts the watch as the bob crosses the middle, counts the crossings and stops the watch on the last, and records.
 * The mistakes are options: each is what a student really does wrong.
 */
import { mulberry32, gaussian } from '../../../../shared/numerics.js';
import { usePendulum } from './engine/usePendulum.js';

export const get = () => usePendulum.getState();
export const rad = (deg) => (deg * Math.PI) / 180;

/** The zero error of the callipers three times, then the bob at three turns. */
export function measureBob({ zeros = 3, turns = [0, 60, 120], eye = 'centre' } = {}) {
  const s = get(); s.setEye(eye);
  s.setHold('none'); s.setJaws(0); for (let k = 0; k < zeros; k += 1) get().recordCal();
  get().setHold('bob'); for (const d of turns) { get().turnBob(d); get().setJaws(0); get().recordCal(); }
  get().setHold('none');
}

/** Time `N` swings at the length that is set and write it down. Returns the row. */
export function timeRun({ N = 20, pullDeg = 8, settle = 3, style = 'gentle', miscount = 0, startHeld = false, reaction = null, rngSeed = 5, record = true } = {}) {
  const rr = mulberry32(rngSeed); const delay = () => (reaction ? Math.max(0, (reaction.mean ?? 0) + (reaction.sd ?? 0) * gaussian(rr)) * (get().speed || 1) : 0);
  get().catchBob(); get().tallyReset(); get().watchReset(); get().setStyle(style);
  const L = (get().noted?.ell ?? get().ell()) + 0.0125; const cm = L * Math.sin(rad(pullDeg)) * 100;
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

/** The whole sheet: the bob, then several lengths, each timed once (or `repeats` times). */
export function careful({
  knots = [40, 55, 70, 85, 100, 120], N = 20, pullDeg = 8, bob = 'steel', stand = 'heavy', medium = 'still', radius = true, zero = true, eye = 'centre', repeats = 1, style = 'gentle', speed = 1, reaction = null,
} = {}) {
  get().reset(); get().clearRows(); get().setSpeed(speed);
  if (get().swing !== 'still') get().catchBob();
  get().setBob(bob); get().setStand(stand); get().setMedium(medium); get().setEye(eye);
  if (radius) measureBob({ zeros: zero ? 3 : 0, eye });
  for (const k of knots) {
    for (let rep = 0; rep < repeats; rep += 1) {
      get().catchBob(); get().setKnot(k); get().noteLength();
      timeRun({ N, pullDeg, style, reaction, rngSeed: 100 + k + rep });
    }
  }
  return get().analysis;
}
