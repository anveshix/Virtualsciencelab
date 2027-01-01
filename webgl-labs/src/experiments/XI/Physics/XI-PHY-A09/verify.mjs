/** XI-PHY-A09 — limiting friction. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { station, useFriction } from './engine/useFriction.js';
import { CFG, forces, muAt, panGrams } from './engine/friction.js';

const v = verifier('XI-PHY-A09');
const get = () => useFriction.getState();
const fresh = () => { get().reset(); get().clearNotebook(); };
const prepare = (d = {}) => { get().wipe(); get().weigh(); get().setScrew(-get().hidden.tilt * 180 / Math.PI); get().setPulley(0); Object.entries(d).forEach(([k, x]) => get()[k](x)); };

fresh(); prepare();
const h = get().hidden;
v.close(forces(get()).th, 0, 1e-9, 'the levelling screw takes the hidden tilt out exactly');

/* Add in 1 g steps and tap, the way the sheet says. */
const findLimit = () => {
  get().bringBack(); get().emptyPan();
  const add = (g) => get().addWeight(g);
  for (let grams = 0; grams < 400; grams += 1) {
    add(1); get().advance(0.5); get().tap(); get().advance(0.6);
    if (get().motion === 'sliding') { get().advance(1.5); return panGrams(get()); }
    if (get().motion === 'blocked') return panGrams(get());
    if (get().pan.length > 60) { const t = panGrams(get()); get().emptyPan(); add(50); add(Math.max(0, t - 50)); get().advance(0.5); }
  }
  return null;
};
const F0 = findLimit();
const expect = h.mu * (h.M * 1000) - h.pan * 1000;
v.check(F0 !== null && Math.abs((F0 - expect / CFG.eta) ) < 12, `with no load the block starts to creep with ${F0} g of weights in the pan, as μk N predicts (≈ ${(expect / CFG.eta).toFixed(0)} g)`);
v.check(get().motion === 'sliding' || get().motion === 'blocked', 'and it does move');

/* The static threshold is higher than the kinetic one: without a tap the same weight leaves it at rest. */
get().bringBack(); get().advance(2);
v.check(get().motion === 'rest', 'without the tap the same weight does not free the block (static friction exceeds kinetic)');

/* Too heavy runs away, and is called so. */
get().emptyPan(); [50, 50, 50, 20].forEach((g) => get().addWeight(g)); get().advance(0.8);
v.check(get().motion !== 'rest' || get().x > 0, 'a pan far too heavy breaks the block free by itself');
get().advance(2);
v.check(get().lastSlide === 'running', 'and the slide is seen as speeding up');

/* A full notebook of five loads. */
fresh(); prepare();
const records = [];
for (const loads of [0, 1, 2, 3, 4]) {
  get().setLoads(loads); get().bringBack(); const F = findLimit(); get().record(); records.push(F);
}
const a = get().analysis;
v.check(a.n === 5 && a.loads === 5, `five rows at five loads are used (${a.n} used, ${a.loads} loads)`);
v.close(a.mu, h.mu, h.mu * 0.05, 'the slope of F against R through the origin is the coefficient of kinetic friction');
v.check(Math.abs(a.intercept) < 0.12, `the free line passes near the origin (cuts at ${a.intercept.toFixed(3)} N)`);
v.check(!a.flags.some((f) => /wiped|weighed|level|horizontal/.test(f)), 'a careful run carries no blame for the bench');
v.check(a.series[0].points.length === 5, 'the graph has the five points the student wrote');

/* Faults are named. */
fresh(); get().setScrew(1.5); get().setPulley(3); findLimit(); get().record();
const b = get().analysis.flags.join(' ');
v.check(/not wiped/.test(b) && /not level/.test(b) && /not horizontal/.test(b) && /not weighed/.test(b), 'an unlevelled, dusty, unweighed bench with a high pulley is each named');

/* A weight that did not move it is not the limiting friction. */
fresh(); prepare(); get().addWeight(5); get().advance(0.5); get().record();
v.check(get().rows[0].motion === 'rest' && get().analysis.n === 0 && /did not move/.test(get().analysis.flags.join(' ')), 'a reading at rest is left out of the line and said so');

/* The dust makes the friction patchy and larger. */
fresh(); const dusty = muAt({ ...get(), x: 0.05 }); prepare(); const clean = muAt({ ...get(), x: 0.05 });
v.check(dusty > clean, `wiping lowers the friction (${dusty.toFixed(3)} → ${clean.toFixed(3)})`);

/* Determinism and reveal. */
fresh(); prepare(); get().reveal();
v.check(!get().revealed && get().message.key === 'nothing-yet', 'true values are not given before a reading');
get().reset(); v.check(get().hidden.mu === h.mu, 'a fresh bench is the same bench again');
v.check(station.fsm.motion.state === 'rest' && get().motion === 'rest', 'the motion machine and the store agree');
v.done();
