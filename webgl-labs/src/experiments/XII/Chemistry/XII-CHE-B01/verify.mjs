/** XII-CHE-B01 — thiosulphate and acid. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useLab } from './engine/useThio.js';

const v = verifier('XII-CHE-B01');
const get = () => useLab.getState();
/* A run: measure out, warm, start, stop the instant the change is complete, record, wash. */
const run = (set = () => {}, { wash = true, late = 0, early = false } = {}) => {
  set(); get().advance(200); get().start();
  for (let i = 0; i < 20000 && get().vanishedAt === null; i += 1) get().advance(early ? 0.01 : 0.1);
  get().advance(late); get().stop(); const row = get().record(); if (wash) get().wash(); return row;
};
get().reset(); get().clearNotebook(); get().setSpeed(0);
v.check(get().record() === null, 'nothing to record before a run');
for (const [thio, water] of [[50, 0], [40, 10], [30, 20], [20, 30], [10, 40]]) run(() => { get().setThio(thio); get().setWater(water); });
let a = get().analysis;
v.close(a.order, 1, 0.05, 'first order from five concentrations');
v.check(!a.flags.some((f) => !/activation energy/.test(f)), `careful runs are not faulted (${a.flags.join(' | ')})`);
get().clearNotebook(); get().setThio(50); get().setWater(0);
for (const target of [25, 35, 45, 55]) run(() => get().setTarget(target));
a = get().analysis;
v.close(a.Ea, 48, 5, 'activation energy from four temperatures');
v.check(get().rows.at(-1).time < get().rows[0].time / 4, 'thirty degrees warmer, more than four times faster');
get().clearNotebook(); get().setTarget(25); run(() => {}, { wash: false }); run(() => {});
v.check(get().analysis.flags.some((f) => /unwashed/.test(f)), 'an unwashed flask is named');
get().clearNotebook(); run(() => {}, { late: 30 });
v.check(get().analysis.flags.some((f) => /long after/.test(f)), 'stopping late is named');
get().clearNotebook(); get().start(); get().advance(5); get().stop(); get().record(); get().wash();
v.check(get().analysis.flags.some((f) => /before the change/.test(f)), 'stopping early is named');
get().clearNotebook(); for (const [thio, water] of [[50, 0], [30, 0], [20, 0]]) run(() => { get().setThio(thio); get().setWater(water); });
v.check(get().analysis.flags.some((f) => /total volume/.test(f)), 'leaving the water out is named');
get().start(); v.check(get().record() === null, 'no time is recorded while the watch runs'); get().wash();
v.done();
