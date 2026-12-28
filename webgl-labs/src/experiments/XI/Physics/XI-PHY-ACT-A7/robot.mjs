/**
 * robot.mjs — a scripted student for XI-PHY-ACT-A7. It works the bench the way the sheet says, through the store's actions only: the bob hung at the length, the rest position read on
 * the scale with the bob hanging still, the bob drawn aside and let go gently with the watch started as it goes, and the scale read at the end of a swing at regular intervals, `n` times.
 * The mistakes are options: each is what a student really does wrong.
 */
import { usePendulumDamping } from './engine/usePendulumDamping.js';

export const get = () => usePendulumDamping.getState();

/** The whole sheet. `interval` is the bench time, s, between one reading and the next. Returns the notebook's analysis. */
export function careful({
  bob = 'brass', A0 = 12, stand = 'heavy', medium = 'still', lenCm = 100, interval = 120, n = 8, eye = 'centre', restEye = null, restNotes = 3, how = 'end', style = 'gentle', speed = 1, watch = true,
} = {}) {
  get().reset(); get().clearRows(); get().setSpeed(speed);
  if (get().swing !== 'still') get().catchBob();
  get().setBob(bob); get().setStand(stand); get().setMedium(medium); get().setLen(lenCm);
  get().setEye(restEye ?? eye); for (let i = 0; i < restNotes; i += 1) get().noteRest();
  get().setEye(eye); get().setStyle(style);
  get().pullAside(A0); get().release(); if (watch) get().watchStart();
  for (let i = 0; i < n; i += 1) {
    if (i > 0) get().advance(interval);
    if (how === 'end') get().readEnd(); else get().readNow();
  }
  return get().analysis;
}
