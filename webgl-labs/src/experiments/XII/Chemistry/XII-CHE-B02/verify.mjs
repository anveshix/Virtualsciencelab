/** XII-CHE-B02 — the iodine clock. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useLab } from './engine/useIodine.js';

const v = verifier('XII-CHE-B02');
const get = () => useLab.getState();
/* A run: measure out, warm, start, stop the instant the change is complete, record, wash. */
const run = (set = () => {}, { wash = true, late = 0, early = false } = {}) => {
  set(); get().advance(200); get().start();
  for (let i = 0; i < 20000 && get().vanishedAt === null; i += 1) get().advance(early ? 0.01 : 0.1);
  get().advance(late); get().stop(); const row = get().record(); if (wash) get().wash(); return row;
};
get().reset(); get().clearNotebook(); get().setSpeed(0);
v.check(get().record() === null, 'nothing to record before a run');
for (const [ki, water] of [[4, 16], [8, 12], [12, 8], [16, 4], [20, 0]]) run(() => { get().setKi(ki); get().setWater(water); });
let a = get().analysis;
v.close(a.order, 1, 0.05, 'first order in iodide');
v.check(!a.flags.some((f) => !/activation energy/.test(f)), `careful runs are not faulted (${a.flags.join(' | ')})`);
get().clearNotebook(); get().setKi(10); get().setWater(10);
for (const target of [20, 25, 35, 45]) run(() => get().setTarget(target));
v.close(get().analysis.Ea, 42, 5, 'activation energy from four temperatures');
get().clearNotebook(); get().setTarget(25); for (const ki of [6, 10, 14]) run(() => { get().setKi(ki); });
v.check(get().analysis.flags.some((f) => /peroxide concentration changed/.test(f)), 'changing the iodide without the water changes two things');
get().clearNotebook(); get().setStarch('stale'); run(); v.check(get().analysis.flags.some((f) => /Stale/.test(f)), 'stale starch is named');
get().clearNotebook(); get().setStarch('fresh'); get().setSpeed(16); run(); get().setSpeed(0);
v.check(get().analysis.flags.some((f) => /16/.test(f)), 'timing with the bench racing is named');
v.done();
