/**
 * robot.mjs — a scripted student for XI-PHY-A07. It works the bench the way the sheet says, through the store's actions only: it measures the bob with the callipers (the zero first), sets a length,
 * notes it against the rule, draws the bob aside, lets go, waits a few swings, starts the watch as the bob crosses the middle, counts the crossings and stops the watch on the last, and records.
 * The mistakes are options: each is what a student really does wrong.
 */
import { makeRobot, rad } from '../../../../shared/pendulum/robotKit.mjs';
import { usePendulum } from './engine/usePendulum.js';

export const get = () => usePendulum.getState();
export { rad };

const { measureBob, timeRun } = makeRobot(get);
export { measureBob, timeRun };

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
