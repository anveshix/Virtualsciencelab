/** XI-PHY-ACT-B5 — what makes heat leak. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useFactors } from './engine/useFactors.js';

const v = verifier('XI-PHY-ACT-B5');
const get = () => useFactors.getState();
const run = () => { get().setAuto(60); get().begin(); get().advance(600); };
get().reset(); get().clearNotebook();
run();
v.close(get().analysis.table[0].k, 0.00089, 0.0002, 'cooling constant of 200 cm³ of water in dull black, s⁻¹');
v.check(get().analysis.flags.some((f) => /one thing changed/.test(f)), 'one run alone concludes nothing');
get().setSurface('polished'); run();
let a = get().analysis;
v.check(a.fair.length === 1 && a.fair[0].factor === 'surface' && /Dull black/.test(a.fair[0].faster.key), 'black against polished is a fair test, and black cools faster');
get().setSurface('dullBlack'); get().setLid(true); run(); get().setLid(false); get().setVolume(400); run(); get().setVolume(200); get().setLiquid('glycerine'); run();
a = get().analysis;
const k = (re) => a.table.find((g) => re.test(g.key)).k;
v.check(k(/^Water, Dull black, open, 200/) > k(/^Water, Dull black, lidded, 200/), 'a lid slows it');
v.check(k(/^Water, Dull black, open, 400/) < k(/^Water, Dull black, open, 200/), 'more water cools slower');
v.check(k(/^Glycerine/) > 0 && k(/^Glycerine/) !== k(/^Water, Dull black, open, 200/), 'another liquid, another constant');
v.check(!a.flags.some((f) => /one factor/.test(f)), 'changing one thing at a time is not faulted');
get().clearNotebook(); get().setLiquid('water'); run(); get().setSurface('polished'); get().setVolume(300); run();
v.check(get().analysis.flags.some((f) => /one factor/.test(f)), 'changing two at once is');
v.done();
