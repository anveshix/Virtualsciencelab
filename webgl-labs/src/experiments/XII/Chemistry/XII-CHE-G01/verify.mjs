/** XII-CHE-G01 — preparation. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { melt, prepare } from '../../../../shared/synthesis/robot.mjs';
import { station, useLab } from './engine/useSynthesis.js';

const get = () => useLab.getState();
get().reset(); get().clearNotebook(); get().setSpeed(0);
const flags = () => get().analysis.flags.join(' | ');

const v = verifier('XII-CHE-G01');
v.check(get().record() === null, 'nothing to record before weighing');
const { crude, pure } = prepare(station, 'acetanilide');
v.check(crude.yieldPct > 68 && crude.yieldPct < 90, `crude yield is realistic (${crude.yieldPct} %)`);
v.check(pure.yieldPct < crude.yieldPct && pure.yieldPct > 45, `recrystallising costs yield (${pure.yieldPct} %)`);
v.check(pure.high > crude.high - 0.1 && pure.low > crude.low + 3, `and sharpens the melting point (${crude.melts} → ${pure.melts})`);
v.close(pure.high, 114.3, 2, 'pure acetanilide melts near 114 °C');
v.check(!flags(), `careful work is not faulted (${flags()})`);
get().clearNotebook(); const hot = prepare(station, 'acetanilide', { bath: 'hot', recryst: false });
v.check(hot.crude.high < crude.high && /above 60/.test(flags()), 'run hot, the product darkens and melts low');
get().clearNotebook(); prepare(station, 'acetanilide', { pace: 'all', recryst: false }); v.check(/all at once/.test(flags()), 'dumping the anhydride in is named');
get().clearNotebook(); prepare(station, 'acetanilide', { ml: 40, recryst: true }); v.check(/Too little hot solvent/.test(flags()), 'too little water is named');
get().clearNotebook(); prepare(station, 'acetanilide', { dry: 0, recryst: false }); v.check(/damp/.test(flags()), 'weighing it wet is named');
get().clearNotebook(); prepare(station, 'acetanilide', { rate: 'fast', recryst: false }); v.check(/heating fast/.test(flags()), 'reading the melting point in a fast flame is named');
v.done();
