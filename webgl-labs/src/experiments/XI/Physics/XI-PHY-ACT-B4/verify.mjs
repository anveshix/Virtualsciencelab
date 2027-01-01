/** XI-PHY-ACT-B4 — detergent. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { detergent } from './engine/useDetergent.js';

const v = verifier('XI-PHY-ACT-B4');
const get = () => detergent.useStore.getState();
const find = (z) => { get().setCoarse(Math.floor(z * 20) / 20); get().setFine(Math.round((z - get().coarse) * 1000) / 1000); };
const measure = (conc) => { get().setConc(conc); get().wet(); get().advance(4); find(detergent.meniscusAt(get())); get().noteMeniscus(); find(get().hidden.surface); get().noteSurface(); get().record(); };
get().reset(); get().clearNotebook(); get().measureBore();
for (const c of [0, 0.02, 0.06, 0.15, 0.3]) measure(c);
const T = get().rows.map((r) => r.T);
v.close(T[0], 72, 4, 'clean water about 72 mN/m');
v.check(T[1] < T[0] - 8 && T[2] < T[1] - 6, `a little detergent lowers it sharply (${T.join(', ')})`);
v.check(Math.abs(T[4] - T[3]) < 2 && Math.abs(T[4] - 31) < 3, 'then it stops at about 31 mN/m');
v.check(!get().analysis.flags.some((f) => /clean water|concentrations/.test(f)), 'a complete run is not faulted for its design');
v.done();
