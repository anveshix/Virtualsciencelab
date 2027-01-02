/** XI-PHY-A10 — force along an inclined plane. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useIncline } from './engine/useIncline.js';
import { CFG, panGrams, shownAngle, trueAngle } from './engine/incline.js';

const v = verifier('XI-PHY-A10');
const get = () => useIncline.getState();
const fresh = () => { get().reset(); get().clearNotebook(); };
const prepare = () => { get().weigh(); get().setScrew(-get().hidden.tilt); get().setThread(0); get().setEye('centre'); };
const setPan = (grams) => {
  get().emptyPan(); let left = Math.max(0, Math.round(grams));
  for (const w of [100, 50, 20, 10, 5, 2, 1]) while (left >= w) { get().addWeight(w); left -= w; }
};
/** Add a gram at a time from `start`, tapping, until the roller no longer runs down: the least weight that holds it; then on until it moves up: the greatest. */
const balance = () => {
  const trial = (g) => { get().bringBack(); setPan(g); get().setHeld(false); get().advance(0.4); get().tap(); get().advance(1.4); return get().motion === 'rest' ? 'rest' : get().v > 0 || get().lastRoll === 'up' ? 'up' : 'down'; };
  const W = get().hidden.M * 1000; const guess = W * Math.sin((trueAngle(get()) * Math.PI) / 180) - get().hidden.pan * 1000;
  let lo = null; let hi = null;
  for (let g = Math.max(0, Math.round(guess - 25)); g < guess + 30; g += 1) { const r = trial(g); if (r === 'rest') { if (lo === null) lo = g; hi = g; } else if (r === 'up') break; }
  return { lo, hi };
};

fresh(); prepare();
get().record(); v.check(get().rows.length === 0 && get().message.key === 'held', 'a roller held in the hand is not a balance: nothing is written');
v.close(trueAngle(get()), get().angle, 1e-9, 'with the base levelled the plane is at the angle set');
v.close(shownAngle(get()), get().angle + get().hidden.zero, 1e-9, 'the protractor, fixed to the base, shows the angle to the base with its own zero error');
const h = get().hidden;
const recs = [];
for (const ang of [10, 20, 30, 40, 50, 60]) {
  get().setAngle(ang); const { lo, hi } = balance();
  recs.push({ ang, lo, hi });
  for (const g of [lo, hi]) { get().bringBack(); setPan(g); get().setHeld(false); get().advance(0.4); get().tap(); get().advance(1.4); get().record(); }
}
v.check(recs.every((r) => r.lo !== null && r.hi > r.lo), `at every angle a range of weights holds the roller still (${recs.map((r) => `${r.ang}°: ${r.lo}–${r.hi}`).join(', ')})`);
v.check(recs[5].hi - recs[5].lo < recs[5].hi * 0.08, 'and the range is narrow, rolling friction being small');
const a = get().analysis;
v.check(a.n === 12 && a.angles === 6, `twelve balanced rows at six angles (${a.n})`);
v.close(a.W, h.M * 1000, h.M * 1000 * 0.03, 'the slope of F against sin θ gives the roller’s weight');
v.check(a.r2 > 0.995, `the points lie on a line (r² = ${a.r2.toFixed(4)})`);
v.check(Math.abs(a.intercept) < 6, `a free line passes close to the origin (${a.intercept.toFixed(1)} gwt)`);
v.check(!a.flags.some((f) => /level|weighed|parallel|side|rolling/.test(f)), 'a careful run carries no blame for the bench');

fresh(); get().setThread(6); get().setEye('left'); get().setAngle(20); setPan(20); get().setHeld(false); get().advance(1.5); get().record();
v.check(get().rows[0].state !== 'at rest' && /rolling|left out/.test(get().analysis.flags.join(' ')) && get().analysis.n === 0, 'a roller that ran down is not a balance, and the notebook says so');
fresh(); get().setThread(6); get().setAngle(20); const r = balance(); get().bringBack(); setPan(r.lo); get().setHeld(false); get().advance(0.4); get().tap(); get().advance(1.4); get().record();
v.check(/not level|not weighed|not run parallel/.test(get().analysis.flags.join(' ')), 'an unlevelled, unweighed bench with a crooked thread is named');
v.check(get().motion === 'rest' || get().motion === 'stopped', 'the machine is in a state that fits the picture');
v.done();
