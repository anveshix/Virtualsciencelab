/** XI-PHY-B04 — capillary rise. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { rise, TUBES } from './engine/useRise.js';
import { waterT } from '../../../../shared/capillary/physics.js';

const v = verifier('XI-PHY-B04');
const get = () => rise.useStore.getState();
const find = (z) => { get().setCoarse(Math.floor(z * 20) / 20); get().setFine(Math.round((z - get().coarse) * 1000) / 1000); };
get().reset(); get().clearNotebook();
for (const t of Object.keys(TUBES)) { get().setTube(t); get().wet(); get().advance(4); get().measureBore(); find(rise.meniscusAt(get())); get().noteMeniscus(); find(get().hidden.surface); get().noteSurface(); get().record(); }
const a = get().analysis; const p = get().rows.map((r) => r.product);
v.check(a.n === 4, 'four tubes');
v.check((Math.max(...p) - Math.min(...p)) / (p.reduce((x, y) => x + y, 0) / p.length) < 0.04, `r × h is the same for all four (${p.map((x) => x.toFixed(4)).join(', ')})`);
v.close(a.T, waterT(20) * 1000, 1.5, 'surface tension of water at 20 °C');
v.close(a.slope, (2 * waterT(20)) / (998.36 * 9.81) * 1e4, 0.004, 'the h–1/r line has slope 2T/ρg');
get().setTubeState('greasy'); get().wet(); get().advance(4); find(rise.meniscusAt(get())); get().noteMeniscus(); find(get().hidden.surface); get().noteSurface(); get().record();
v.check(get().rows.at(-1).T < a.T * 0.7, 'a greasy tube gives a far smaller T');
get().setTubeState('clean'); get().setLiquid('mercury'); get().wet(); get().advance(4);
v.check(get().h < 0, 'mercury sinks in the tube');
v.done();
