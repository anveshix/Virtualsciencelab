/** XI-PHY-B05 — Stokes' law. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useStokes } from './engine/useStokes.js';
import { etaOf, lowerDepth, terminalVelocity, upperDepth } from './engine/stokes.js';

const v = verifier('XI-PHY-B05');
const get = () => useStokes.getState();
const run = () => {
  get().letGo();
  while (get().drop === 'falling' && get().y < upperDepth(get())) get().advance(0.05);
  get().startWatch();
  while (get().drop === 'falling' && get().y < lowerDepth(get())) get().advance(0.05);
  get().stopWatch(); get().record(); get().zeroWatch();
};
get().reset(); get().clearNotebook();
v.close(terminalVelocity(get()) * 100, 3.1, 0.25, 'a 3 mm steel sphere in castor oil at 20 °C falls at about 3 cm/s');
v.check(get().drop === 'ready', 'nothing falls until released');
for (const ball of ['steel2', 'steel3', 'steel4']) { get().setBall(ball); get().screwGauge(); run(); }
let a = get().analysis;
v.check(a.n === 3, 'three falls recorded');
v.close(a.eta, etaOf('castorOil', 20), 0.09, 'viscosity within the sheet’s tolerance');
v.close(a.slopeEta, etaOf('castorOil', 20), 0.1, 'and from the slope of v against r²');
v.check(!a.flags.some((f) => /watch|terminal|Stokes|bubble|wall|narrow|label/.test(f)), `a careful run is not faulted (${a.flags.join(' | ')})`);
get().setBall('steel6'); get().screwGauge(); run();
v.check(/Stokes/.test(get().analysis.flags.join(' ')), 'a big fast sphere is named as outside Stokes');
v.check(get().rows.at(-1).eta > a.eta * 1.05, 'and reads high');
get().clearNotebook(); get().setBall('steel3'); get().setPrep('dry'); run();
v.check(/bubble/.test(get().analysis.flags.join(' ')), 'a dry sphere carries a bubble');
get().clearNotebook(); get().setPrep('wet'); get().setRelease('wall'); get().screwGauge(); run();
v.check(get().rows.at(-1).eta > etaOf('castorOil', 20) * 1.08, 'beside the wall the sphere is slower and η reads high');
get().setRelease('axis'); get().setLiquid('glycerine'); get().setBall('nylon3'); get().letGo();
v.check(get().drop === 'floating', 'nylon floats in glycerine');
get().setLiquid('engineOil'); get().setBall('steel6'); get().setUpper(2); get().clearNotebook(); run();
v.check(get().rows.at(-1).truth.settling && get().rows.at(-1).truth.re > 1, 'a fat sphere in thin oil has not settled 2 cm down');
v.done();
