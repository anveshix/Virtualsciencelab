/** XII-CHE-A02 — dialysis. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useDialysis } from './engine/useDialysis.js';
import { tauMin } from './engine/dialysis.js';

const v = verifier('XII-CHE-A02');
const get = () => useDialysis.getState();
const base = { membrane: 'parchment', bag: 'medium', stirred: true, temp: 25 };
v.close(tauMin(base), 30, 1e-9, 'parchment, medium bag, stirred at 25 °C: half an hour');
v.check(tauMin({ ...base, temp: 40 }) < 24 && tauMin({ ...base, stirred: false }) === 45 && tauMin({ ...base, bag: 'large' }) > 40, 'warmer is faster, still water and a big bag slower');
get().reset(); get().clearNotebook(); get().setSpeed(0);
v.check(get().record() === null, 'nothing to record without a titration');
const study = ({ membrane = 'parchment', water = 'beaker', change = true, times = [5, 15, 30, 45, 60, 90] } = {}) => {
  get().newBag(); get().setMembrane(membrane); get().setWater(water); get().lower();
  let t = 0; for (const m of times) { while (t < m - 1e-9) { const step = Math.min(5, m - t); get().advance(step * 60); t += step; if (change) get().freshWater(); } get().titrate(); get().record(); }
};
study();
let a = get().analysis;
v.close(a.tau, 30, 2, 'the time constant from the graph');
v.check(get().rows.at(-1).removedPct > 93, 'about 95 per cent gone in an hour and a half');
v.check(!a.flags.length, `careful work is not faulted (${a.flags.join(' | ')})`);
get().clearNotebook(); study({ change: false });
v.check(get().analysis.tau > 34 && get().analysis.flags.some((f) => /not changed/.test(f)), `never changing the water stalls it (apparent τ ${get().analysis.tau.toFixed(0)} min)`);
v.check(get().rows.at(-1).insideMm > 0.5, 'and leaves a plateau');
get().clearNotebook(); study({ change: false, water: 'running' });
v.close(get().analysis.tau, 30, 2, 'running water does the changing for you');
get().clearNotebook(); study({ membrane: 'torn', times: [5, 10, 20] });
v.check(get().analysis.flags.some((f) => /torn/.test(f)) && get().escaped > 0.5, 'a torn membrane is found out');
get().torchOn(); v.check(get().torch && get().escaped > 0.15, 'the torch shows the colloid outside');
get().clearNotebook(); get().torchOn(); study({ times: [200, 320, 380] });
v.check(get().coagulated && get().analysis.flags.some((f) => /coagulated/.test(f)), 'left for hours the sol coagulates');
get().clearNotebook(); get().newBag(); get().setMembrane('parchment'); get().lower(); for (let i = 0; i < 3; i += 1) { get().advance(60); get().titrate(); get().record(); }
v.check(get().analysis.flags.some((f) => /bunched/.test(f)), 'readings bunched together are named');
v.done();
