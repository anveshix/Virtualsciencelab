/** XII-CHE-G02 — preparation. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { melt, prepare } from '../../../../shared/synthesis/robot.mjs';
import { station, useLab } from './engine/useSynthesis.js';

const get = () => useLab.getState();
get().reset(); get().clearNotebook(); get().setSpeed(0);
const flags = () => get().analysis.flags.join(' | ');

const v = verifier('XII-CHE-G02');
const { crude, pure } = prepare(station, 'dibenzal');
v.check(crude.yieldPct > 58 && crude.yieldPct < 82, `crude yield (${crude.yieldPct} %)`);
v.close(pure.high, 112, 1.5, 'pure dibenzalacetone melts at 112 °C');
v.check(!flags(), `careful work is not faulted (${flags()})`);
get().clearNotebook(); const quick = prepare(station, 'dibenzal', { min: 3, recryst: false });
v.check(quick.crude.high < crude.high && /much of the starting material/.test(flags()), 'cut short, mono product lowers the melting point');
get().clearNotebook(); get().newBatch(); get().setA3(5); prepare(station, 'dibenzal', { min: 30, recryst: false });
v.check(get().rows.at(-1).yieldPct < crude.yieldPct, 'with too little base the condensation is incomplete');
get().setA3(20);
v.done();
