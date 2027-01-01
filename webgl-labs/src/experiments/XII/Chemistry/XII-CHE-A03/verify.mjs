/** XII-CHE-A03 — emulsifying agents. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useEmulsion } from './engine/useEmulsion.js';
import { filmMm, ratioOf, separationS } from './engine/emulsion.js';

const v = verifier('XII-CHE-A03');
const get = () => useEmulsion.getState();
v.close(separationS({ oil: 'mustard', agent: 'none', pct: 0, shake: 30 }), 65, 1e-9, 'plain mustard oil and water part in a little over a minute');
v.check(ratioOf('soap', 1) > 12 && ratioOf('detergent', 1) > ratioOf('soap', 1), 'detergent beats soap, soap multiplies the time many times over');
v.check((ratioOf('soap', 5) - ratioOf('soap', 2)) / ratioOf('soap', 2) < 0.15, 'beyond about 2 % more soap achieves little');
v.check(filmMm(99, 100) === 0 && filmMm(101, 100) > 0, 'no oil shows until the first film');
get().reset(); get().clearNotebook(); get().setSpeed(0);
v.check(get().record() === null, 'nothing to record before the watch is stopped');
/** Shake, stand, and stop the watch at the first visible film (or `at` × that time). */
const run = ({ oil = 'mustard', agent = 'none', pct = 1, shake = 30, at = 1.02, test = false, call } = {}) => {
  get().newTube(); get().setOil(oil); get().setAgent(agent); get().setPct(pct); get().setShake(shake); get().fill(); get().shakeTube();
  get().advance(get().tSep * at);
  get().stopWatch();
  if (test) { get().dropTest(); get().setCalled(call ?? (agent === 'limewater' ? 'water-in-oil' : agent === 'none' ? 'neither' : 'oil-in-water')); }
  return get().record();
};
run(); run({ agent: 'soap', test: true }); run({ agent: 'limewater', test: true }); run({ agent: 'detergent' });
let a = get().analysis;
v.check(a.parts.length === 3 && a.parts[0].ratio > 12 && a.parts[0].ratio < 20, `stabilisation ratio of soap (${a.parts[0].ratio.toFixed(1)})`);
v.check(a.parts[2].ratio > a.parts[0].ratio, 'detergent is better still');
v.check(!a.flags.length, `careful work is not faulted (${a.flags.join(' | ')})`);
v.check(get().rows[1].type === 'oil-in-water' && get().rows[2].type === 'water-in-oil', 'the drop test sorts the two types');
get().clearNotebook(); run({ agent: 'soap' });
v.check(/no emulsifier/.test(get().analysis.flags.join(' ')), 'a missing control is named');
get().clearNotebook(); run(); run({ agent: 'soap', shake: 60 });
v.check(/different times/.test(get().analysis.flags.join(' ')), 'unequal shaking is named');
v.check(get().rows[1].timeS > 1.4 * separationS({ oil: 'mustard', agent: 'soap', pct: 1, shake: 30 }), 'and lengthens the time');
get().clearNotebook(); run({ at: 0.8 });
v.check(/before any oil/.test(get().analysis.flags.join(' ')), 'stopping early is named');
get().clearNotebook(); run({ at: 1.5 });
v.check(/stopped late/.test(get().analysis.flags.join(' ')), 'stopping late is named');
get().clearNotebook(); run({ agent: 'soap', test: true, call: 'water-in-oil' });
v.check(/called wrongly/.test(get().analysis.flags.join(' ')), 'a wrong verdict is named');
v.check(separationS({ oil: 'castor', agent: 'none', pct: 0, shake: 30 }) > separationS({ oil: 'coconut', agent: 'none', pct: 0, shake: 30 }), 'viscous castor oil parts more slowly on its own');
v.done();
