/** XII-CHE-G03 — preparation. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { melt, prepare } from '../../../../shared/synthesis/robot.mjs';
import { station, useLab } from './engine/useSynthesis.js';

const get = () => useLab.getState();
get().reset(); get().clearNotebook(); get().setSpeed(0);
const flags = () => get().analysis.flags.join(' | ');

const v = verifier('XII-CHE-G03');
const { crude, pure } = prepare(station, 'nitro');
v.check(crude.yieldPct > 55 && crude.yieldPct < 78, `crude yield (${crude.yieldPct} %)`);
v.close(pure.high, 214, 2, 'pure p-nitroacetanilide melts at 214 °C');
v.check(pure.low > crude.low + 3, 'recrystallising from ethanol removes the ortho isomer');
v.check(!flags(), `careful work is not faulted (${flags()})`);
get().clearNotebook(); const warm = prepare(station, 'nitro', { bath: 'room', pace: 'all', recryst: false });
v.check(/above 15/.test(flags()) && warm.crude.high < crude.high - 2, 'warm and all at once: ortho isomer, melts low');
get().clearNotebook(); prepare(station, 'nitro', { washMl: 0, recryst: false }); v.check(/Acid is still/.test(flags()), 'unwashed crystals keep their acid');
v.done();
