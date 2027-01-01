/** XI-PHY-ACT-B3 — liquid expansion. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useExpansion } from './engine/useExpansion.js';
import { H0, levelMm, volumeRatio } from './engine/expansion.js';

const v = verifier('XI-PHY-ACT-B3');
const get = () => useExpansion.getState();
get().reset(); get().clearNotebook();
v.check(Math.abs(levelMm(get()) - H0) < 1e-9, 'cold, the level stands at the fill mark');
v.close((volumeRatio('water', 21) - 1) * 1e4, 2.1, 0.15, 'water’s expansivity at 20 °C is about 2.1 × 10⁻⁴');
get().noteLevel(); get().heat(); get().advance(600); get().lower(); let dip = H0; for (let i = 0; i < 15; i += 1) { get().advance(1); dip = Math.min(dip, levelMm(get())); }
v.check(dip < H0 - 3, `plunged into the hot bath, the level first dips as the glass grows (${(H0 - dip).toFixed(1)} mm)`);
get().advance(900);
v.check(levelMm(get()) > H0 + 80 && !get().spilled, 'then it climbs the stem');
get().record(); get().lift(); get().coolBath(); get().advance(1800);
v.check(Math.abs(levelMm(get()) - H0) < 2, 'and returns as the bath cools');
/* A liquid of constant expansivity gives its own value back. */
get().clearNotebook(); get().setLiquid('glycerine'); get().noteLevel(); get().heat(); get().lower();
for (const r of [10, 20, 30, 40]) { get().setRise(r); get().advance(900); get().record(); }
let a = get().analysis;
v.check(a.n === 4, 'four temperatures');
v.close(a.real, 5.0e-4, 0.15e-4, 'glycerine’s real expansivity');
v.close(a.apparent, 5.0e-4 - 2.7e-5, 0.15e-4, 'and the apparent one is less by the glass’s');
v.check(!a.flags.length, `a careful run is not faulted (${a.flags.join(' | ')})`);
get().setCorrect(false); v.check(get().analysis.flags.some((f) => /flask expands/.test(f)), 'ignoring the flask is named');
get().setCorrect(true); get().setLiquid('water'); get().clearNotebook(); get().noteLevel(); get().heat(); get().setRise(40); get().advance(600); get().lower(); get().advance(30); get().record();
v.check(get().analysis.flags.some((f) => /caught up/.test(f)), 'an early reading is named');
get().setLiquid('alcohol'); get().setStem('narrow'); get().setVolume(500); get().noteLevel(); get().heat(); get().setRise(60); get().lower(); get().advance(900); get().record();
v.check(get().spilled && get().analysis.flags.some((f) => /overflowed/.test(f)), 'too much alcohol in a fine stem overflows');
v.done();
