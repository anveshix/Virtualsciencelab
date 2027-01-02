/** XI-PHY-ACT-B6 — depression of a loaded scale. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useBeam } from './engine/useBeam.js';
import { inertia, settledBeam, staticDepression } from './engine/beam.js';

const v = verifier('XI-PHY-ACT-B6');
const get = () => useBeam.getState();
const settle = () => get().advance(9);
get().reset(); get().clearNotebook(); const h = get().hidden;
settle();
v.check(settledBeam(get()), 'the unloaded scale sags under its own weight and comes to rest');
v.close(get().y, staticDepression(get()), 2e-4, 'at the depression the beam equation gives');
get().setLoad(200); get().advance(0.05);
v.check(!settledBeam(get()), 'loaded, it rings');
get().record();
v.check(get().rows.length === 0 && get().message.key === 'ringing', 'and cannot be read while it moves');
settle(); get().record();
v.check(get().rows.length === 0 && get().message.key === 'zero', 'nor without the unloaded reading');
const run = (arr, span) => {
  get().setArr(arr); get().setSpan(span); settle(); get().noteZero();
  for (const load of [100, 200, 300, 400]) { get().setLoad(load); settle(); get().record(); }
  get().setLoad(0); settle();
};
get().measureB(); get().measureD();
run('cantilever', 50); run('centre', 50);
const a = get().analysis;
v.check(a.n === 8 && a.groups.length === 2, `eight readings in two groups (${a.n})`);
v.close(a.pair, 16, 1.6, 'end-loaded depresses about sixteen times as much as middle-loaded');
v.close(a.E, h.E, h.E * 0.05, 'Young’s modulus from the slopes matches the wood');
v.check(!a.flags.some((f) => /measured|eye/.test(f)), 'a careful run carries no blame');
get().clearNotebook(); get().reset(); get().setArr('cantilever'); settle(); get().noteZero(); get().setLoad(300); settle(); get().record();
v.check(/not measured/.test(get().analysis.flags.join(' ')), 'assumed dimensions are named');
v.close(inertia(28, 6), (0.028 * 0.006 ** 3) / 12, 1e-20, 'second moment of area bd³/12');
/* Creep and recovery. */
get().reset(); get().setLoad(400); settle(); const y1 = get().y; get().advance(90); const y2 = get().y;
v.check(y2 > y1 * 1.002, `the wood creeps under load (${(y1 * 1000).toFixed(2)} → ${(y2 * 1000).toFixed(2)} mm)`);
v.done();
