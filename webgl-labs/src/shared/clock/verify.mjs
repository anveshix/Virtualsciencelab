/** shared/clock — the two rate laws, what the observer sees, and the design of a study. */
import { verifier } from '../station/verifyKit.mjs';
import { advance, analyse, arrhenius, blueness, concentration, totalMl, visibility } from './physics.js';

const v = verifier('shared/clock');
v.close(arrhenius(1, 48000, 35) / arrhenius(1, 48000, 25), 1.87, 0.03, '48 kJ/mol: ten degrees nearly doubles the rate');
const base = { flask: 'running', T: 25, target: 25, th: 25, product: 0, elapsed: 0, residue: 0, cross: 'bold', starch: 'fresh', vanishedAt: null };
const thio = { ...base, kind: 'thio', thio: 50, water: 0, acid: 5 };
const time = (s) => { let x = s; for (let i = 0; i < 100000 && x.vanishedAt === null; i += 1) x = { ...x, ...advance(x, 0.05) }; return x; };
v.close(concentration(thio), 0.1364, 1e-3, '50 mL made up to 55 mL');
const t50 = time(thio).vanishedAt; const t25 = time({ ...thio, thio: 25, water: 25 }).vanishedAt;
v.check(t50 > 35 && t50 < 50, `the cross takes about forty seconds (${t50.toFixed(1)} s)`);
v.close(t25 / t50, 2, 0.06, 'half the thiosulphate takes twice as long');
v.check(time({ ...thio, cross: 'faint' }).vanishedAt < t50 * 0.8, 'a faint cross disappears sooner');
v.check(time({ ...thio, residue: 1 }).vanishedAt < t50, 'an unwashed flask hides it sooner');
v.close(time({ ...thio, thio: 25, acid: 2.5 }).vanishedAt / t50, 2, 0.06, 'half of everything and no water: same concentration, shallow flask, twice the time');
v.check(visibility(thio) > 0.99, 'the cross starts bold');
const iodine = { ...base, kind: 'iodine', ki: 10, water: 10, h2o2: 10 };
v.close(totalMl(iodine), 40, 1e-9, 'forty millilitres');
const ti = time(iodine).vanishedAt;
v.check(ti > 15 && ti < 30, `the clock strikes after about twenty seconds (${ti.toFixed(1)} s)`);
v.check(blueness({ ...iodine, product: 1e-4 }) === 0, 'no colour while the thiosulphate lasts');
v.close(time({ ...iodine, ki: 20, water: 0 }).vanishedAt / ti, 0.5, 0.03, 'twice the iodide, half the time');
v.check(time({ ...iodine, starch: 'stale' }).vanishedAt > ti * 1.08, 'stale starch is late');
const row = (conc, tempC, t, peroxide) => ({ conc, tempC, time: t, totalMl: 55, peroxide, truth: {} });
const a = analyse([row(0.1, 25, 60), row(0.05, 25, 120), row(0.025, 25, 240), row(0.1, 35, 32), row(0.1, 45, 17.4)], 'thio');
v.close(a.order, 1, 0.01, 'order one from the concentration study');
v.close(a.Ea, 49, 3, 'and an activation energy from the temperature study');
v.done();
