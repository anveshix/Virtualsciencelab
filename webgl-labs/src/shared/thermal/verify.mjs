/** The cooling model: the fit recovers a pure exponential, vessels rank as they should, and the kit logs what it is told to. */
import { verifier } from '../station/verifyKit.mjs';
import { conductance, fitDecay, psat } from './cooling.js';
import { createCooling } from './createCooling.js';

const v = verifier('shared/thermal');
const pts = Array.from({ length: 8 }, (_, i) => [i * 60, 40 * Math.exp(-0.0017 * i * 60)]);
v.close(fitDecay(pts).k, 0.0017, 1e-9, 'the fit recovers k from a pure exponential');
v.close(psat(100), 101.3, 2, 'saturation pressure of water at 100 °C');
const C = { side: 0.38, rad: 0.17, top: 0.3, lid: 0.08, evap: 0.045, base: 0, curve: 0.2 };
const g = (finish, lid) => conductance(C, { finish, lid }, 1, 60, 25);
v.check(g('blackened', false) > g('polished', false) * 1.15, 'a blackened surface loses heat faster than a polished one');
v.check(g('polished', true) < g('polished', false) * 0.75, 'and a lid slows it markedly');
const kit = createCooling({ code: 'T', seed: 3, apparatus: { room: 20, T: 20 }, start: () => ({ T: 60, reading: 60 }), physics: (s, dt) => { const T = s.T - ((s.T - 20) * 0.002) * dt; return { T, reading: T }; }, row: () => ({}), analyse: (rows) => ({ n: rows.length, flags: [] }) });
const get = () => kit.useStore.getState();
v.check(get().record() === null && get().message.key === 'cold', 'nothing can be read before the run starts');
get().setAuto(60); get().begin(); get().advance(300);
v.check(get().rows.length === 6 && get().rows[5].time === 300, `a timed log takes a reading every minute, the first at once (${get().rows.length})`);
get().record();
v.check(get().rows.length === 7 && get().rows[6].how === 'by hand', 'and a reading by hand sits beside them');
v.done();
