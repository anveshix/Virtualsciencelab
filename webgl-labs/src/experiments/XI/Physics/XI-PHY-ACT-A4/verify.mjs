/** XI-PHY-ACT-A4 — rolling friction. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useRolling } from './engine/useRolling.js';
import { CFG, SURFACES, panGrams, tiltOf } from './engine/rolling.js';

const v = verifier('XI-PHY-ACT-A4');
const get = () => useRolling.getState();
const DEG = Math.PI / 180;
const fresh = () => { get().reset(); get().clearNotebook(); };
const prepare = () => { get().weigh(); get().setScrew(-get().hidden.tilt / DEG); get().setPulley(0); };
const setPan = (grams) => { get().emptyPan(); let left = Math.round(grams * 10); for (const w of CFG.weights) { const t = Math.round(w * 10); while (left >= t) { get().addWeight(w); left -= t; } } };
/** Smallest pan weight (0.1 g steps) that, tapped, gets the body moving. */
const least = (lo, hi) => {
  const moves = (g) => { get().bringBack(); setPan(g); get().advance(0.4); get().tap(); get().advance(1.5); return get().motion !== 'rest'; };
  let a = lo; let b = hi;
  while (b - a > 0.15) { const m = (a + b) / 2; if (moves(m)) b = m; else a = m; }
  moves(b); return b;
};
fresh(); prepare(); const h = get().hidden;
v.close(tiltOf(get()), 0, 1e-12, 'the screw takes the tilt out');
for (const loads of [0, 1, 2, 3]) { get().setLoads(loads); least(0, 8); get().record(); }
let a = get().analysis;
const truth = SURFACES.wood.roll * h.k.wood;
v.check(a.n === 4 && a.groups[0].loads === 4, 'four loads give four rows');
v.close(a.groups[0].mu, truth, truth * 0.15, 'the slope of F against R is the rolling coefficient on polished wood');
get().setMode('locked'); for (const loads of [0, 1, 2]) { get().setLoads(loads); least(60, 250); get().record(); }
a = get().analysis;
const slide = a.groups.find((g) => g.mode === 'sliding');
v.close(slide.mu, SURFACES.wood.slide * h.k.wood, 0.02, 'locked, the roller slides with the sliding coefficient');
v.check(a.ratios[0].ratio > 45 && a.ratios[0].ratio < 100, `sliding friction is some ${a.ratios[0].ratio.toFixed(0)} times rolling`);
v.check(!a.flags.some((f) => /level|weighed|parallel/.test(f)), 'a careful run carries no blame for the bench');

/* A hair of tilt matters at these forces. */
fresh(); get().weigh(); get().setPulley(0); const zero = least(0, 8); get().record();
v.check(/not level enough/.test(get().analysis.flags.join(' ')), 'an unlevelled plane is named');
v.check(Math.abs(zero - (truth * (h.M * 1000) - h.pan * 1000)) > 0.3 || Math.abs(h.tilt) < 0.03 * DEG, `and shifts the weight needed (${zero.toFixed(1)} g)`);

fresh(); prepare(); get().setSurface('glass'); const g1 = least(0, 8); get().setSurface('mat'); const g2 = least(0, 20);
v.check(g2 > g1 + 2, `the rubber mat needs more than the glass (${g1.toFixed(1)} g against ${g2.toFixed(1)} g)`);
fresh(); prepare(); get().advance(0.5); get().record();
get().addWeight(0.2); get().advance(0.4); get().record();
v.check(get().rows[0].motion === 'rest' && /did not move/.test(get().analysis.flags.join(' ')), 'a pan too light is recorded as not moving and left out');
v.done();
