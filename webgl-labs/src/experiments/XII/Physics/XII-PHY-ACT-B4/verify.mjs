/** XII-PHY-ACT-B4 — slab lateral deviation, on the store. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { indexOf } from '../../../../shared/pinbench/physics.js';
import { slabRun, sweep } from '../../../../shared/pinbench/robot.mjs';
import { useLab } from './engine/useSlab.js';

const v = verifier('XII-PHY-ACT-B4');
const get = () => useLab.getState();
get().reset(); get().clearNotebook();
let a = slabRun(get, { par: true });
v.close(a.mu, indexOf('crown', 'sodium'), 0.04, `μ from sin i against sin r (${a.mu.toFixed(3)})`);
v.check(a.residual < 1.2, `the measured shift follows d = t sin(i − r)/cos r (r.m.s. ${a.residual.toFixed(2)} mm)`);
v.check(!a.flags.length, `careful work is not faulted (${a.flags.join(' | ')})`);
const last = get().rows.at(-1); v.check(last.shift > 4 && last.shift < 30, `the shift is a few mm to a few cm (${last.shift} mm at ${last.i}°)`);
get().clearNotebook(); a = slabRun(get, { along: true }); v.check(a.flags.some((f) => /along the face/.test(f)), 'measuring along the face is named');
v.check(get().rows.at(-1).shift > last.shift * 1.3, 'and comes out far too long');
get().clearNotebook(); a = slabRun(get, { glass: 'perspex', par: true }); v.check(a.flags.some((f) => /not quite parallel/.test(f)), 'a Perspex slab with wedged faces is found out by the parallel check');
get().clearNotebook(); a = slabRun(get, { glass: 'dense' }); v.close(a.mu, 1.72, 0.05, `dense flint: a higher μ (${a.mu.toFixed(3)})`);
get().clearNotebook(); a = slabRun(get, { angles: [30, 40] }); v.check(a.flags.some((f) => /Only 2/.test(f)), 'two readings are too few');
get().clearNotebook(); a = slabRun(get, { angles: [30, 35, 40, 45] }); v.check(a.flags.some((f) => /span too little/.test(f)), 'a narrow range of angles is named');
get().clearNotebook(); a = slabRun(get, { gap: 2 }); v.check(a.flags.some((f) => /few centimetres/.test(f)), 'pins close together are named');
get().clearNotebook(); slabRun(get, { thick: 1.5, angles: [60] }); const thin = get().rows.at(-1).shift; slabRun(get, { thick: 4.5, angles: [60] }); const thick = get().rows.at(-1).shift;
v.close(thick / thin, 3, 0.5, 'three times the thickness gives three times the shift');
v.check(get().reads.shift === null && get().reads.i === null, 'recording clears what was read, so nothing is recorded twice');
v.done();
