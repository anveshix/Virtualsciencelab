/** XII-CHE-C03 — mixing acetone and chloroform. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useLab } from './engine/useMixing.js';

const v = verifier('XII-CHE-C03');
const get = () => useLab.getState();
const run = (fraction, { where = 'hood', stopper = 'stoppered', wait = 30 } = {}) => {
  get().newRun(); get().setFraction(fraction); get().setWhere(where); get().setStopper(stopper); get().setPlace('bath'); get().setLid('on'); get().setStir('stirring');
  get().advance(150); get().note(); get().add(); get().advance(wait); return get().record();
};
get().reset(); get().clearNotebook();
const half = run(0.5);
v.check(half.deltaC > 12 && half.deltaC < 15.5, `equal volumes warm sharply (${half.deltaC} K)`);
v.close(half.enthalpyKJ, -1.9, 0.15, 'per mole of mixture');
for (const f of [0.2, 0.35, 0.65, 0.8]) run(f);
const g = get().analysis.groups; const top = g.reduce((m, x) => (Math.abs(x.mean) > Math.abs(m.mean) ? x : m));
v.check(Math.abs(top.x - 0.5) < 0.1, `the most heat is near equal numbers of molecules (x = ${top.x.toFixed(2)})`);
v.close(g.find((x) => x.key === 'x0.20').mean, -1.9 * 4 * 0.214 * 0.786, 0.15, 'and falls away towards pure chloroform');
v.check(!get().analysis.flags.length, `careful runs are not faulted (${get().analysis.flags.join(' | ')})`);
get().clearNotebook(); run(0.5, { where: 'bench' });
v.check(/fume cupboard/.test(get().analysis.flags.join(' ')), 'working on the open bench is named');
get().clearNotebook(); get().reset(); get().setStopper('open'); get().advance(300); run(0.5, { stopper: 'open' });
v.check(/evaporation/.test(get().analysis.flags.join(' ')), 'an unstoppered cylinder is named');
v.done();
