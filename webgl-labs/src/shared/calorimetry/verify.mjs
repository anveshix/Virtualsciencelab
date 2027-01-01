/** shared/calorimetry — the three heats, their bookkeeping and a step that stays stable with an almost empty cup. */
import { verifier } from '../station/verifyKit.mjs';
import { advance, heatOf, mixingH, mixture, molesOf, neutralH } from './physics.js';

const v = verifier('shared/calorimetry');
v.close(neutralH('hcl', 'naoh'), -57.1, 1e-9, 'strong with strong');
v.close(neutralH('ch3cooh', 'naoh'), -55.4, 1e-9, 'ethanoic acid gives a little less');
v.close(neutralH('hcl', 'nh4oh'), -51.5, 1e-9, 'ammonia solution noticeably less');
v.close(mixture(100, 0.5).x, 0.52, 0.002, 'equal volumes are nearly equal numbers of molecules');
v.close(mixingH(0.5), -1.9, 1e-9, 'greatest at x = 0.5');
v.check(mixingH(0) === 0 || Math.abs(mixingH(0)) < 1e-12, 'nothing from a pure liquid');
v.close(molesOf({ mode: 'dissolution', mass: 5, solute: 'kno3' }), 0.04946, 1e-4, 'moles of 5 g of potassium nitrate');
v.close(heatOf({ mode: 'neutralisation', molarity: 1, volume: 100, acid: 'hcl', base: 'naoh' }), 5710, 1, '0.1 mol of water formed gives 5.71 kJ');
/* A cup holding no first liquid (pure acetone) must not blow up. */
let s = { mode: 'mixing', volume: 100, fraction: 1, calorimeter: 'glass', cup: 'fresh', stirrer: 'still', lid: 'on', stopper: 'stoppered', place: 'bench', T: 25, Tw: 27, T2: 24, th: 25, th2: 24, datum: 25, p: 0, f: 1, peak: 0, since: 0, trace: [] };
for (let i = 0; i < 400; i += 1) s = { ...s, ...advance(s, 0.25) };
v.check(Number.isFinite(s.T) && s.T > 24.9 && s.T < 27.1, `an empty cup just takes the wall's temperature (${s.T.toFixed(2)} °C)`);
v.done();
