/** XII-PHY-B05 — prism minimum deviation, on the store. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { indexOf } from '../../../../shared/pinbench/physics.js';
import { prismRun, sweep } from '../../../../shared/pinbench/robot.mjs';
import { useLab } from './engine/usePrism.js';

const v = verifier('XII-PHY-B05');
const get = () => useLab.getState();
get().reset(); get().clearNotebook();
v.check(get().record() === null && get().message.key === 'noreads', 'nothing to record before anything is read');
get().outlineIt(); get().setIncidence(40); get().pinEmergent(); v.check(get().message.key === 'look', 'the emergent pins wait for the incident pins');
get().setMeasure('delta'); get().readIt(); v.check(get().message.key === 'read' && get().reads.delta === null, 'nothing can be read before the marks are joined');
get().newSheet(); get().clearNotebook();

let a = prismRun(get);
v.close(a.A, 60.35, 1, `A measured on the outline, good to a degree (${a.A.toFixed(2)}°)`);
v.close(a.mu, indexOf('crown', 'sodium'), 0.025, `μ from a careful run (${a.mu.toFixed(3)})`);
v.close(a.iMin, 49.5, 5, `the parabola puts the minimum near 49.5° (${a.iMin.toFixed(1)}°)`);
v.check(a.low && a.low.delta < 40.5, `and the lowest reading taken is near the true 39° (${a.low?.delta}°)`);
v.check(a.n === 9 && !a.flags.length, `careful work is not faulted (${a.flags.join(' | ')})`);
get().clearNotebook();

a = prismRun(get, { aReads: 0 }); v.check(a.flags.some((f) => /assumed to be 60/.test(f)), 'skipping the measurement of A is named');
get().clearNotebook(); a = prismRun(get, { gap: 2.5 }); v.check(a.flags.some((f) => /few centimetres apart/.test(f)), 'pins set close together are named');
const close = a.mu;
get().clearNotebook(); const wide = prismRun(get, { gap: 9 }); v.check(Math.abs(wide.mu - 1.5168) < 0.03, `and a wide spacing keeps μ sure (${wide.mu.toFixed(3)} vs ${close.toFixed(3)} at 2.5 cm)`);
get().clearNotebook(); a = prismRun(get, { source: 'white' }); v.check(a.flags.some((f) => /coloured fringe/.test(f)), 'white light is named');
get().clearNotebook(); a = prismRun(get, { eye: 'left' }); v.check(a.flags.some((f) => /eye off/.test(f)), 'an eye off to one side is named');
get().clearNotebook(); a = prismRun(get, { angles: sweep(56, 72, 4) }); v.check(a.flags.some((f) => /not bracketed/.test(f)), 'readings only on the far side of the minimum do not bracket it');
get().clearNotebook(); a = prismRun(get, { angles: [40, 50, 60] }); v.check(a.flags.some((f) => /Only 3/.test(f)), 'three readings are too few');
get().clearNotebook(); a = prismRun(get, { prism: 'flint60' }); v.close(a.mu, indexOf('flint', 'sodium'), 0.03, `flint glass gives a higher μ (${a.mu.toFixed(3)})`);
get().clearNotebook(); get().newSheet(); get().setPrism('crown60'); get().outlineIt(); get().setIncidence(25); get().pinIncident();
v.check(get().tir && /No ray/.test(get().message.title), 'at 25° nothing emerges and the bench says why');
get().pinEmergent(); v.check(get().board === 'incident', 'and no emergent pins can be stuck');
v.done();
