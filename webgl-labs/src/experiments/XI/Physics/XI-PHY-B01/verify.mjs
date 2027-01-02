/** XI-PHY-B01 — Young's modulus. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useSearle } from './engine/useSearle.js';
import { CFG, area, bubble, level, stress } from './engine/searle.js';

const v = verifier('XI-PHY-B01');
const get = () => useSearle.getState();
const settle = () => get().advance(4);
/** Bring the screw up to the bubble from below, as a careful student would. */
const centre = () => { const s = get(); get().setScrew(s.hidden.start + s.ext - 0.12); get().setScrew(Math.round((s.hidden.start + s.ext) * 100) / 100); };
const step = (kg) => { get().setLoad(kg); settle(); centre(); get().record(); };
get().reset(); get().clearNotebook();
get().setLoad(3); settle(); get().setLoad(0); settle();                                   /* straighten the kinks first */
get().measureL(); get().gauge(); get().gauge(); get().gauge(); get().gaugeShut();
get().setLoad(1); settle(); get().record();
v.check(get().rows.length === 0 && get().message.key === 'zero', 'no extension without the unloaded reading');
step(0);
v.check(level(get()) && Math.abs(bubble(get())) < 0.4, 'the screw brings the bubble to the centre');
for (const kg of [1, 2, 3, 4, 5, 6]) step(kg);
for (const kg of [4, 2, 0]) step(kg);
let a = get().analysis; const h = get().hidden;
v.close(a.Y, h.Y.steel, h.Y.steel * 0.05, 'Young’s modulus of steel from the slope');
v.check(!a.limit && !a.flags.some((f) => /bubble|backlash|permanent|limit|measured|gauge/i.test(f)), `a careful steel run is not faulted (${a.flags.join(' | ')})`);
v.close(a.slope, (h.L / (area(h.d.steel) * h.Y.steel)) * 1000, 0.002, 'extension per newton is L/AY (mm/N)');
/* Copper past its limit. */
get().setMaterial('copper'); get().clearNotebook(); get().setLoad(2); settle(); get().setLoad(0); settle(); get().measureL(); get().gauge(); get().gauge(); get().gauge();
step(0); for (const kg of [1, 2, 3, 4, 4.5, 5]) step(kg);
v.check(stress(get(), 5) > 200e6 && get().analysis.limit !== null, `copper leaves the straight line past its elastic limit (${get().analysis.limit?.load} kg)`);
step(0);
v.check(get().rows.at(-1).drift > 0.1, `and does not come back: ${get().rows.at(-1).drift} mm permanent set`);
/* Aluminium snaps. */
get().setMaterial('aluminium'); get().clearNotebook(); get().setLoad(6); settle();
v.check(get().wire === 'snapped', 'an overloaded aluminium wire snaps');
get().record();
v.check(get().message.key === 'snapped', 'and nothing can be read');
get().freshWire();
v.check(get().wire === 'intact' && get().load === 0, 'a fresh wire starts again');
/* Backlash. */
get().setMaterial('steel'); get().setLoad(0); settle(); get().setScrew(1); get().setScrew(5); const s = get(); get().setScrew(Math.round((s.hidden.start + s.ext) * 100) / 100);
const fromAbove = bubble(get()); get().setScrew(1); get().setScrew(Math.round((s.hidden.start + s.ext) * 100) / 100);
v.check(Math.abs(bubble(get()) - fromAbove) > 0.2 && CFG.gain > 0, 'brought from above or below, the screw leaves the bubble in different places (backlash)');
v.done();
