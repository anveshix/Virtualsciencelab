/** XII-CHE-C02 — enthalpy of neutralisation. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useLab } from './engine/useNeutralisation.js';

const v = verifier('XII-CHE-C02');
const get = () => useLab.getState();
const run = (acid, base, { bath = true, wait = 30 } = {}) => {
  get().newRun(); get().setAcid(acid); get().setBase(base); get().setPlace(bath ? 'bath' : 'bench'); get().setLid('on'); get().setStir('stirring');
  get().advance(150); get().note(); get().add(); get().advance(wait); return get().record();
};
get().reset(); get().clearNotebook();
const strong = run('hcl', 'naoh');
v.check(strong.deltaC > 6 && strong.deltaC < 7.5, `1 M pairs warm by about 6.7 K (${strong.deltaC} K)`);
v.close(strong.enthalpyKJ, -57.1, 2, 'strong acid with strong base');
v.close(run('ch3cooh', 'naoh').enthalpyKJ, -55.4, 2, 'ethanoic acid');
v.close(run('hcl', 'nh4oh').enthalpyKJ, -51.5, 2, 'ammonia solution');
v.check(!get().analysis.flags.length, `careful runs are not faulted (${get().analysis.flags.join(' | ')})`);
get().clearNotebook(); get().reset(); run('hcl', 'naoh', { bath: false });
v.check(/same temperature/.test(get().analysis.flags.join(' ')), 'solutions at different temperatures are named');
get().clearNotebook(); get().setMolarity(0.5); get().setVolume(100); run('hcl', 'naoh');
v.close(get().rows[0].enthalpyKJ, -57.1, 3, 'halving the strength halves the rise, not the enthalpy');
v.check(get().rows[0].deltaC < 4, 'and the rise is half');
v.done();
