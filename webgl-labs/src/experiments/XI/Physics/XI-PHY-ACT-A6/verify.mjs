/** XI-PHY-ACT-A6 — double inclined plane. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useIncline2 } from './engine/useIncline2.js';
import { height } from './engine/incline2.js';

const v = verifier('XI-PHY-ACT-A6');
const get = () => useIncline2.getState();
const roll = (mark) => { get().setMark(mark); get().let(); get().advance(1.6); };
get().reset(); get().clearNotebook(); get().weigh(); get().setScrew(-get().hidden.tilt);
const h = get().hidden;
roll(45);
v.check(get().top !== null && get().top < 0.45, `the ball climbs part of the way up the far board (${(get().top * 100).toFixed(1)} of 45 cm)`);
get().advance(45);
v.check(get().ball === 'rest' && Math.abs(get().s) < 0.02, 'and in the end it comes to rest at the join');
for (const m of [45, 45, 45, 35, 25]) { roll(m); get().record(); get().advance(8); }
let a = get().analysis;
const polished = a.byTrack[0].ratio;
v.check(polished > 0.85 && polished < 0.93, `on the polished track the ratio of heights is about ${polished.toFixed(3)}`);
v.check(a.byTrack[0].spread < 0.05, `and much the same from any height (range ${a.byTrack[0].spread.toFixed(3)})`);
/* The energy balance against the model: h2/h1 = (1 − μ cotθ1)(1 − jolt)/(1 + μ cotθ2). */
const cot = 1 / Math.tan((15 * Math.PI) / 180);
const predicted = ((1 - h.mu.polished * cot) * (1 - h.jolt)) / (1 + h.mu.polished * cot);
v.close(polished, predicted, 0.02, 'the ratio is what rolling resistance and the jolt predict');
get().setTrack('rough'); for (const m of [45, 45, 45]) { roll(m); get().record(); get().advance(8); }
a = get().analysis;
v.check(a.byTrack.find((g) => g.track === 'rough').ratio < polished - 0.1, 'on the rough track it falls markedly');
v.check(!a.flags.some((f) => /level|pushed|weighed/.test(f)), 'a careful run carries no blame');
v.close(height(45, 15), 45 * Math.sin((15 * Math.PI) / 180), 1e-12, 'heights are the scale reading times sin θ');
/* A push and a sloping base are caught. */
get().clearNotebook(); get().setTrack('polished'); get().setGentle('pushed'); roll(40); get().record();
v.check(get().analysis.n === 0 && /pushed/.test(get().analysis.flags.join(' ')), 'a pushed ball is left out and said so');
get().reset(); get().clearNotebook(); get().setGentle('gentle'); roll(40); get().record();
v.check(/not level/.test(get().analysis.flags.join(' ')), 'an unlevelled base is named');
get().setEye('left'); get().record();
v.check(get().rows.length === 2, 'a reading from one side can still be written (the student’s choice)');
v.done();
