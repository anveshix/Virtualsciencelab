/**
 * quality.js — how much picture this computer can afford. It starts full, and drops to lite once (and stays there, so a
 * bench never flickers between the two) if the device says it is small or the frames keep coming slowly.
 *
 *   full  soft shadows, sharp (up to 2× pixels)
 *   lite  no shadow maps, one pixel per pixel
 *
 * `?quality=lite` or `?quality=full` on the address overrides the guess, for a teacher who knows the room.
 */
import { createMachine } from './machine/machine.js';

function guess() {
  if (typeof window === 'undefined') return 'full';
  const asked = new URLSearchParams(window.location.search).get('quality');
  if (asked === 'lite' || asked === 'full') return asked;
  const n = window.navigator;
  return (n.deviceMemory ?? 8) <= 2 || (n.hardwareConcurrency ?? 8) <= 2 ? 'lite' : 'full';
}

export const quality = createMachine({
  id: 'quality',
  initial: guess(),
  states: { full: { on: { SLOW: 'lite' } }, lite: {} },
});
quality.reflect('data-quality');

/** Frames slower than this, for two windows running, are too slow. */
export const SLOW_FRAME = 1 / 24;
export const WINDOW_S = 3;
export const WARMUP_S = 4;      // loading and shader compiling say nothing about the machine
const AWAY_S = 2;               // a gap this long is a hidden tab, not a slow frame

/** Pure: the next tally after a frame of `dt` seconds. `slow` is true when it is time to drop. */
export function tally(w, dt) {
  if (!(dt > 0) || dt > AWAY_S) return { ...w, slow: false };
  const t = w.t + dt; const n = w.n + 1;
  if (t < WINDOW_S) return { t, n, bad: w.bad, slow: false };
  const bad = t / n > SLOW_FRAME ? w.bad + 1 : 0;
  return { t: 0, n: 0, bad, slow: bad >= 2 };
}
