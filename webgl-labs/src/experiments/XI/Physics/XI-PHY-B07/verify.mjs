/** XI-PHY-B07 — method of mixtures. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useMixtures } from './engine/useMixtures.js';
import { idealMix } from './engine/mixtures.js';

const v = verifier('XI-PHY-B07');
const get = () => useMixtures.getState();
const run = (mixFor = 70) => {
  get().again(); get().noteWater(); get().heat(); get().advance(600); get().move(); get().advance(25);
  for (let t = 0; t < mixFor; t += 5) { get().advance(5); get().noteHighest(); }
  get().record(); return get().rows.at(-1);
};
get().reset(); get().clearNotebook();
v.close(idealMix(get()), 28.8, 0.4, 'copper at 95 °C into 150 g at 25 °C ends near 29 °C');
v.check(get().record() === null, 'nothing is worked out without the three temperatures');
const r = run();
v.close(r.s, 385, 30, 'copper’s specific heat within the sheet’s tolerance');
v.close(r.tf, 28.7, 0.5, 'the mixture peaks near 29 °C');
v.check(!get().analysis.flags.length, `a careful run is not faulted (${get().analysis.flags.join(' | ')})`);
for (const solid of ['aluminium', 'lead']) { get().setSolid(solid); const x = run(); v.close(x.s, solid === 'aluminium' ? 900 : 128, solid === 'aluminium' ? 45 : 15, `${solid}: ${x.s} J/kg/K`); }
get().setSolid('copper'); get().setTransfer('slow'); const slow = run();
v.check(slow.s < r.s - 10 && get().analysis.flags.some((f) => /slow transfer/.test(f)), `dawdling reads low (${slow.s})`);
get().setTransfer('quick'); get().setUseWE(false); const noWe = run();
v.check(noWe.s < r.s - 10 && get().analysis.flags.some((f) => /water equivalent/.test(f)), `leaving out the calorimeter reads low (${noWe.s})`);
get().setUseWE(true); get().clearNotebook(); get().again(); get().noteWater(); get().heat(); get().advance(600); get().move(); get().advance(8); get().noteHighest(); get().record();
v.check(get().rows.at(-1).truth.early && get().analysis.flags.some((f) => /still warming/.test(f)), 'noting the peak too soon is caught');
get().clearNotebook(); get().again(); get().noteWater(); get().heat(); get().advance(20); get().move(); get().advance(25); get().advance(60); get().noteHighest(); get().record();
v.check(get().analysis.flags.some((f) => /steady/.test(f)), 'moving the block before it is hot is caught');
v.done();
