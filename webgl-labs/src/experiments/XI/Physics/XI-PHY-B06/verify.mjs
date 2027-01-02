/** XI-PHY-B06 — cooling curve. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useCoolingCurve } from './engine/useCoolingCurve.js';

const v = verifier('XI-PHY-B06');
const get = () => useCoolingCurve.getState();
const run = () => { get().clearNotebook(); get().setAuto(60); get().begin(); get().advance(900); return get().analysis; };
get().reset(); get().clearNotebook();
v.check(get().record() === null, 'nothing is read before the water is poured');
const a = run();
v.check(get().rows.length === 16, `a reading every minute for 15 minutes (${get().rows.length})`);
v.close(a.k, 0.00165, 0.0003, 'cooling constant of 100 g in a polished calorimeter, s⁻¹');
v.check(a.r2 > 0.995, `the log graph is straight (R² = ${a.r2.toFixed(4)})`);
v.check(a.bend > 1.0 && a.bend < 1.25, `but not perfectly: early k is ${a.bend.toFixed(2)} of late k`);
v.check(get().rows[0].temp > 78 && get().rows.at(-1).temp > get().room + 5, 'it starts near 80 °C and never reaches the room');
v.check(!a.flags.length, `a careful run is not faulted (${a.flags.join(' | ')})`);
get().setVessel('blackened'); v.check(run().k > a.k * 1.1, 'blackened cools faster');
get().setVessel('polished'); get().setLid(true); v.check(run().k < a.k * 0.75, 'a lid slows it');
get().setLid(false); get().setMass(250); v.check(run().k < a.k, 'more water cools more slowly');
get().setMass(100); get().setStirred(false); const b = run();
v.check(b.flags.some((f) => /stir/.test(f)), 'an unstirred run is named');
v.done();
