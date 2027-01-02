/** XI-PHY-ACT-B1 — wax cooling. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { WAXES, enthalpyAt, stateOf, useWax } from './engine/useWax.js';

const v = verifier('XI-PHY-ACT-B1');
const get = () => useWax.getState();
const run = (secs = 2400) => { get().clearNotebook(); get().begin(); get().advance(secs); return get().analysis; };
const w = WAXES.paraffin;
v.close(stateOf(w, enthalpyAt(w, 80), false).T, 80, 1e-9, 'enthalpy and temperature invert each other');
get().reset(); get().clearNotebook();
const a = run();
v.close(a.plateau, 58, 2, 'the plateau is the melting point of paraffin');
v.check(get().rows.some((r) => r.state === 'clouding') && get().rows.at(-1).state === 'solid', 'it clouds and then sets');
v.check(get().rows.at(-1).temp < 55, 'and goes on cooling as a solid');
v.check(get().freezing === 'solid', 'the wax lifecycle ends solid');
v.check(!a.flags.length, `a good run is not faulted (${a.flags.join(' | ')})`);
get().setWax('stearic'); const b = run(3000);
v.close(b.plateau, 69, 2, 'stearic acid sets at its own temperature');
get().begin(); let low = 100; let back = false;
for (let i = 0; i < 900; i += 1) { get().advance(1); low = Math.min(low, get().T); if (low < 68 && get().T > low + 1) back = true; }
v.check(low < 68 && back, `it undercools to ${low.toFixed(1)} °C and jumps back as it crystallises`);
get().setWax('paraffin'); get().setRoom(65); const c = run();
v.check(c.flags.some((f) => /cannot set/.test(f)) && !Number.isFinite(c.plateau), 'in a room warmer than it melts it never sets');
get().setRoom(28); get().setInterval(300); const d = run();
v.check(get().rows.length <= 9 && (d.flags.some((f) => /step over/.test(f)) || d.points <= 4), 'reading every five minutes barely sees the plateau');
get().setInterval(30); get().setStirred(false); v.check(run().flags.some((f) => /Unstirred/.test(f)), 'unstirred wax is named');
v.done();
