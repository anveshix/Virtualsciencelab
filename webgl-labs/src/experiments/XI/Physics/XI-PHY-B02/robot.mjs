/**
 * A scripted student for XI-PHY-B02: drives the real store, as the buttons would. `careful` does the sheet — the hanger on, the zero read, the weights added one at a time, each read when the
 * pointer has come to rest, then taken off in the same steps — and returns the notebook it ends with. Every way of going wrong is an option.
 */
import { useHelicalSpring } from './engine/useHelicalSpring.js';
import { WEIGHT_G } from './engine/helicalSpring.js';

export const get = () => useHelicalSpring.getState();

const WAIT = { steel: 90, brass: 150, stiff: 60 };
/**
 * @param {object} o
 * @param {string} o.spring    'steel' | 'brass' | 'stiff'
 * @param {number} o.up        weights to go up to (loads 1..up in turn)
 * @param {number|null} o.wait seconds to let the pointer settle after each change (null: what a careful student does for this spring)
 * @param {string} o.style     'gentle' | 'drop'
 * @param {boolean} o.steady   lay a finger on the hanger after each change
 * @param {string} o.eye       where the eye is (or a function of the load: i => eye)
 * @param {boolean} o.zero     read the zero reading with the hanger on
 * @param {boolean} o.hangerOff read the zero with the hanger off (then hang it)
 * @param {boolean} o.back     unload in the same steps and read each, and the zero at the end
 * @param {number} o.backWait  seconds after each removal (null: as `wait`)
 * @param {boolean} o.fresh    start with a new spring (default true)
 * @param {number} o.zeroWait  seconds before the zero is read
 */
export function careful({ spring = 'steel', up = 8, wait = null, style = 'gentle', steady = false, eye = 'level', zero = true, hangerOff = false, back = false, backWait = null, fresh = true, zeroWait = 20 } = {}) {
  const s = get(); if (fresh) s.setSpring(spring); get().setSpeed(1); get().setStyle(style);
  const w = wait ?? WAIT[spring]; const wb = backWait ?? w; const eyeOf = typeof eye === 'function' ? eye : () => eye;
  const rest = (sec) => { if (steady) get().steady(); get().advance(sec); };
  if (hangerOff) { get().unhang(); get().setEye(eyeOf(0)); get().advance(zeroWait); get().read(); get().hang(); get().advance(zeroWait); }
  if (zero) { get().setEye(eyeOf(0)); get().advance(zeroWait); get().read(); }
  for (let i = 1; i <= up; i += 1) { get().addWeight(); rest(w); get().setEye(eyeOf(i)); get().read(); }
  if (back) {
    for (let i = up - 1; i >= 0; i -= 1) { get().removeWeight(); rest(wb); get().setEye(eyeOf(i)); get().read(); }
  }
  return get().analysis;
}
export { WEIGHT_G };
