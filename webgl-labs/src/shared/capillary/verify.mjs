/** The capillary kit: Jurin's law, wetting, grease, mercury, detergent and the microscope routine. */
import { verifier } from '../station/verifyKit.mjs';
import { createCapillary } from './createCapillary.js';
import { CMC, detergentT, riseCm, tensionFrom, waterRho, waterT } from './physics.js';

const v = verifier('shared/capillary');
const clean = { temp: 20, conc: 0, tubeState: 'clean', wetted: true };
v.close(waterT(20) * 1000, 72.7, 0.2, 'water at 20 °C: 72.7 mN/m');
v.close(waterRho(20), 998.21, 0.02, 'and 998.21 kg/m³');
v.close((waterRho(19.5) / waterRho(20.5) - 1) * 1e4, 2.07, 0.02, 'expanding 2.07 × 10⁻⁴ per kelvin');
v.close(riseCm('water', clean, 0.035) * 0.035, 0.148, 0.002, 'r × h ≈ 2T/ρg = 0.148 cm² for water (4.2 cm in a 0.035 cm bore)');
v.close(tensionFrom('water', 20, 0.05, riseCm('water', clean, 0.05)), waterT(20), 1e-9, 'the student’s formula with the meniscus correction inverts the rise exactly');
v.check(riseCm('water', { ...clean, tubeState: 'greasy' }, 0.035) < riseCm('water', clean, 0.035) * 0.65, 'a greasy tube lowers the rise');
v.check(riseCm('mercury', clean, 0.035) < 0, 'mercury is depressed, not raised');
v.close(detergentT(0, 25), waterT(25), 1e-12, 'no detergent is water');
v.close(detergentT(0.3, 25), 0.031, 1e-9, 'beyond the critical concentration it stays at 31 mN/m');
v.check(detergentT(CMC / 4, 25) < waterT(25) * 0.7, 'and falls sharply at first');
const kit = createCapillary({ code: 'TEST', seed: 5, tubes: { a: 0.035, b: 0.05, c: 0.07 }, start: 'a', mode: 'liquid' });
const get = () => kit.useStore.getState();
const find = (zTarget) => { get().setCoarse(Math.floor(zTarget * 20) / 20); get().setFine(Math.round((zTarget - get().coarse) * 1000) / 1000); };
for (const t of ['a', 'b', 'c']) {
  get().setTube(t); get().wet(); get().advance(4); get().measureBore();
  find(kit.meniscusAt(get())); get().noteMeniscus(); find(get().hidden.surface); get().noteSurface(); get().record();
}
const a = get().analysis;
v.check(a.n === 3, `three tubes recorded (${a.n})`);
v.close(a.T, waterT(20) * 1000, 1.5, 'the measured surface tension is the water’s');
v.check(!a.flags.length, `a careful run is not faulted (${a.flags.join(' | ')})`);
get().setTube('a'); get().advance(4); find(kit.meniscusAt(get())); get().noteMeniscus(); find(get().hidden.surface); get().noteSurface(); get().record();
v.check(get().analysis.flags.some((f) => /dry/.test(f)), 'a dry bore is named');
get().setFine(0); get().setCoarse(0); get().noteMeniscus();
v.check(get().message.key === 'blank', 'nothing can be noted with the field empty');
v.done();
