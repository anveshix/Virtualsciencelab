/** XII-CHE-C01 — enthalpy of dissolution. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useLab } from './engine/useDissolution.js';

const v = verifier('XII-CHE-C01');
const get = () => useLab.getState();
const run = (solute, { lid = 'on', stir = 'stirring', wait = 90 } = {}) => {
  get().newRun(); get().setSolute(solute); get().setLid(lid); get().setStir(stir); get().note(); get().add(); get().advance(wait); return get().record();
};
get().reset(); get().clearNotebook();
v.check(get().record() === null, 'nothing to record before anything is added');
get().add(); get().advance(30); v.check(get().record() === null, 'no starting temperature, no result');
const kno3 = run('kno3');
v.check(kno3.deltaC < -3, `potassium nitrate chills the water (${kno3.deltaC} K)`);
v.close(kno3.enthalpyKJ, 34.9, 2, 'and gives its accepted enthalpy');
const anhyd = run('cuso4'); const penta = run('cuso4_5h2o'); const nh4 = run('nh4cl');
v.check(anhyd.deltaC > 4, `anhydrous copper sulphate warms it (${anhyd.deltaC} K)`);
v.close(anhyd.enthalpyKJ, -66.5, 3, 'anhydrous copper sulphate');
v.close(penta.enthalpyKJ, 11.7, 1.5, 'the pentahydrate');
v.close(nh4.enthalpyKJ, 14.8, 1.5, 'ammonium chloride');
const hydration = (g) => g.find((x) => x.key === 'cuso4').mean - g.find((x) => x.key === 'cuso4_5h2o').mean;
v.close(hydration(get().analysis.groups), -78.2, 4, 'Hess: the hydration enthalpy');
v.check(!get().analysis.flags.length, `careful runs are not faulted (${get().analysis.flags.join(' | ')})`);
const faults = (opts, prep = () => {}) => { get().clearNotebook(); prep(); run('kno3', opts); return get().analysis.flags.join(' | '); };
v.check(/complete/.test(faults({ wait: 6 })), 'an early reading is named');
v.check(/stirred/.test(faults({ stir: 'still', wait: 60 })), 'not stirring is named');
v.check(/uncovered/.test(faults({ lid: 'off' })), 'no lid is named');
v.check(/water equivalent was ignored/.test(faults({}, () => get().setCorrect(false))), 'ignoring the calorimeter is named');
v.check(Math.abs(get().rows[0].enthalpyKJ) < 34, 'and the value comes out small');
get().setCorrect(true);
v.check(/glass beaker/i.test(faults({}, () => get().setCalorimeter('glass'))), 'a glass beaker is named');
get().setCalorimeter('polystyrene');
v.check(/divisions/.test(faults({}, () => { get().setMass(1); get().setScale('t1'); })), 'too small a change for the thermometer is named');
get().reset(); get().clearNotebook(); get().setCalorimeter('glass'); get().setLid('on'); get().setStir('stirring'); get().note(); get().add(); get().advance(900); get().record();
v.check(/passed its extreme/.test(get().analysis.flags.join(' ')), 'reading long after the extreme is named');
v.done();
