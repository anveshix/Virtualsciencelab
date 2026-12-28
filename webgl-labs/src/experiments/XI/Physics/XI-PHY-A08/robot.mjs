/**
 * robot.mjs — a scripted student for XI-PHY-A08. It works the bench the way the sheet says, through the store's actions only: the zero error and the diameter of each bob with the callipers,
 * each bob on the balance (tared on an empty pan, weighed when the figure has settled), the effective length set to 100 cm against the rule for each bob in turn, twenty swings timed and
 * recorded. The mistakes are options: each is what a student really does wrong.
 */
import { makeRobot } from '../../../../shared/pendulum/robotKit.mjs';
import { radiusOf } from '../../../../shared/pendulum/notebook.js';
import { ALL_BOBS } from '../../../../shared/pendulum/physics.js';
import { usePendulumMass } from './engine/usePendulumMass.js';
import { BOBS_ON_SHELF } from './engine/pendulumMass.js';

export const get = () => usePendulumMass.getState();
export const { measureBob, timeRun } = makeRobot(get);

const hang = (id) => { get().catchBob(); get().setBob(id); };

/** Put each bob on the pan in turn (the hanging one is changed first, as a student must) and write its mass down. */
export function weighAll(ids, { tare = true, settle = true, tareLoaded = false } = {}) {
  const first = ids.find((id) => id !== get().bobId) ?? ids[0];
  const weigh = (id) => {
    get().setPan('none'); get().advance(2);
    if (tare) get().tareBalance();
    get().setPan(id);
    if (tareLoaded) get().tareBalance();
    get().advance(settle ? 2.5 : 0.3); get().recordMass();
  };
  for (const id of ids) {
    if (id === get().bobId) continue;
    weigh(id);
  }
  /* the bob that was hanging while the others were weighed: swap, and weigh it */
  const was = ids.find((id) => id === get().bobId);
  if (was) { hang(first === was ? ids.find((id) => id !== was) : first); weigh(was); }
  get().setPan('none');
}

/** Bring the pendulum that hangs to `target` m from the cork to the centre of the bob: read the rule, add the radius from the callipers, nudge the thread, again. */
export function setLength(target = 1.0, { radius = true } = {}) {
  get().catchBob();
  const rad = radius ? radiusOf(get().dias, get().zeros, get().bobId).r ?? ALL_BOBS[get().bobId].dMm / 2000 : 0;
  for (let i = 0; i < 14; i += 1) {
    const reading = get().readRule().reading; const err = target - (reading + rad);
    if (Math.abs(err) < 0.00031) break;
    get().nudgeKnot(Math.round(err * 2000) / 2);
  }
}

/** The whole sheet. */
export function careful({
  bobs = ['alum28', 'steel28', 'brass28', 'lead28', 'shell28'], targetCm = 100, N = 20, pullDeg = 8, stand = 'heavy', medium = 'still', calipers = true, zero = true, weigh = true, tare = true, settle = true, tareLoaded = false,
  resetLength = true, radius = true, eye = 'centre', repeats = 1, style = 'gentle', speed = 1, reaction = null, pullByBob = null,
} = {}) {
  get().reset(); get().clearRows(); get().setSpeed(speed);
  if (get().swing !== 'still') get().catchBob();
  get().setStand(stand); get().setMedium(medium); get().setEye(eye);
  if (calipers) for (let i = 0; i < bobs.length; i += 1) { hang(bobs[i]); measureBob({ zeros: i === 0 && zero ? 3 : 0, eye }); }
  if (weigh) weighAll(bobs, { tare, settle, tareLoaded });
  bobs.forEach((id, i) => {
    hang(id);
    if (resetLength || i === 0) setLength(targetCm / 100, { radius: radius && calipers });
    for (let rep = 0; rep < repeats; rep += 1) {
      get().catchBob(); get().noteLength();
      timeRun({ N, pullDeg: pullByBob?.[id] ?? pullDeg, style, reaction, rngSeed: 200 + i * 7 + rep });
    }
  });
  return get().analysis;
}

export { BOBS_ON_SHELF };
