/** XII-CHE-G04 — preparation. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { melt, prepare } from '../../../../shared/synthesis/robot.mjs';
import { station, useLab } from './engine/useSynthesis.js';

const get = () => useLab.getState();
get().reset(); get().clearNotebook(); get().setSpeed(0);
const flags = () => get().analysis.flags.join(' | ');

const v = verifier('XII-CHE-G04');
const { crude, pure } = prepare(station, 'yellow');
v.check(crude.yieldPct > 48 && crude.yieldPct < 75, `crude yield (${crude.yieldPct} %)`);
v.close(pure.high, 126, 2, 'p-aminoazobenzene melts near 126 °C');
v.check(!flags(), `careful work is not faulted (${flags()})`);
get().clearNotebook(); const warm = prepare(station, 'yellow', { bath: 'warm', recryst: false });
v.check(warm.crude.yieldPct < 0.75 * crude.yieldPct, `a diazonium salt made warm is mostly lost (${warm.crude.yieldPct} %)`);
get().clearNotebook(); get().newBatch(); get().setBath('ice'); get().advance(480); get().add1(); get().advance(600); get().add2(); get().advance(300); get().pourIce(); get().filterIt(); get().advance(2400); get().weigh(); melt(station); const cold = get().record();
v.check(cold.high < 112, `never warmed, it stays the pale diazoamino compound (melts ${cold.melts} °C)`);
v.done();
