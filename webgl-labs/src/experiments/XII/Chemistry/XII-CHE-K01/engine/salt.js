/**
 * XII-CHE-K01 — one cation and one anion in a given salt, the anion list now with oxalate. What is written here is what is on this bench and nothing else: the eight bottles, the ions a
 * student may name (the same as the Class XI bench), and the tests — the Class XI ones, and for carbonate and oxalate the ones that tell the two apart. The bench itself — the tubes, the
 * shelf, the notebook, the status line, the model evidence — is shared/saltbench, also the bench of XI-CHE-F01.
 *
 * Oxalate is the reason for this lab. Like carbonate it is the salt of a weak acid, but it gives no gas with dilute acid, so at the preliminary stage it passes for sulfate, chloride or
 * nitrate. It is told by what it does to warm acidified permanganate (a redox reaction, the one titrated in XII-CHE-J01) and by calcium oxalate, which stays in acetic acid where calcium
 * carbonate dissolves. The permanganate test depends on temperature, on acid and on time, and all three are solved in shared/qualitative.
 */
import { createSaltEngine } from '../../../../../shared/saltbench/createSaltEngine.js';
import { CATIONS, ANIONS, CATION_TESTS, ANION_TESTS as STANDARD_ANION_TESTS } from '../../../../../shared/saltbench/standard.js';
import { REAGENTS, PERMANGANATE, LASSAIGNE_REAGENTS } from '../../../../../shared/qualitative/ions.js';
import { analyse, advice, rowExtra } from './notebook.js';

export { CATIONS, ANIONS, CATION_TESTS };

/** `per`: amount of each component per formula unit; `catKey`: the component that counts the cations. */
export const SALTS = [
  { id: 'nh42c2o4', M: 142.11, formula: '(NH₄)₂C₂O₄·H₂O', name: 'ammonium oxalate', cation: 'nh4', anion: 'ox', per: { NH3: 2, ox: 1 }, catKey: 'NH3', look: 'colourless crystals', hex: '#f3f5f6', form: 'small colourless needles, no smell' },
  { id: 'nh42co3', M: 96.09, formula: '(NH₄)₂CO₃', name: 'ammonium carbonate', cation: 'nh4', anion: 'co3', per: { NH3: 2, CO3: 1 }, catKey: 'NH3', look: 'white lumps', hex: '#f5f5f2', form: 'white lumps with a faint smell of ammonia' },
  { id: 'cucl2', M: 170.48, formula: 'CuCl₂·2H₂O', name: 'copper(II) chloride', cation: 'cu2', anion: 'cl', per: { Cu: 1, Cl: 2 }, catKey: 'Cu', look: 'blue-green crystals', hex: '#3f9f86', form: 'blue-green crystals that go damp in the air' },
  { id: 'zno32', M: 297.49, formula: 'Zn(NO₃)₂·6H₂O', name: 'zinc nitrate', cation: 'zn2', anion: 'no3', per: { Zn: 1, NO3: 2 }, catKey: 'Zn', look: 'colourless crystals', hex: '#eef2f4', form: 'colourless crystals that go damp in the air' },
  { id: 'alno33', M: 375.13, formula: 'Al(NO₃)₃·9H₂O', name: 'aluminium nitrate', cation: 'al3', anion: 'no3', per: { Al: 1, NO3: 3 }, catKey: 'Al', look: 'white crystals', hex: '#f4f4f2', form: 'white crystals that go damp in the air' },
  { id: 'bano32', M: 261.34, formula: 'Ba(NO₃)₂', name: 'barium nitrate', cation: 'ba2', anion: 'no3', per: { Ba: 1, NO3: 2 }, catKey: 'Ba', look: 'white crystals', hex: '#f7f7f5', form: 'dense white crystals' },
  { id: 'cacl2', M: 147.01, formula: 'CaCl₂·2H₂O', name: 'calcium chloride', cation: 'ca2', anion: 'cl', per: { Ca: 1, Cl: 2 }, catKey: 'Ca', look: 'white lumps', hex: '#f3f3f0', form: 'white lumps that go damp in the air' },
  { id: 'fe2so43', M: 562, formula: 'Fe₂(SO₄)₃·9H₂O', name: 'iron(III) sulfate', cation: 'fe3', anion: 'so4', per: { Fe: 2, SO4: 3 }, catKey: 'Fe', look: 'pale yellow powder', hex: '#d8c98c', form: 'a pale yellow powder', acid: { SO4: 0.05 } },
];

/** Warm acidified permanganate: acid, then a drop, in a tube that stands at 96 °C for a minute (and, as the control, in the cold for five). */
const WARM_KMNO4 = [['h2so4', 5], ['kmno4', 1, { T: 96, wait: 60 }]];
const COLD_KMNO4 = [['h2so4', 5], ['kmno4', 1, { T: 25, wait: 300 }]];

export const ANION_TESTS = {
  so4: [...STANDARD_ANION_TESTS.so4, WARM_KMNO4],
  cl: [...STANDARD_ANION_TESTS.cl, WARM_KMNO4],
  no3: [...STANDARD_ANION_TESTS.no3, WARM_KMNO4],
  co3: [[['sample', 1], ['hcl', 20, { gas: true }]], [['cacl2', 10], ['acoh', 20]], WARM_KMNO4],
  ox: [[['sample', 1], ['hcl', 20, { fizz: true }]], [['cacl2', 10], ['acoh', 20], ['hcl', 40]], WARM_KMNO4, COLD_KMNO4],
};

const ACOH = { ...LASSAIGNE_REAGENTS.find((r) => r.id === 'acoh'), maxUnits: 40 };

export const engine = createSaltEngine({
  salts: SALTS, seed: 20262, cations: CATIONS, anions: ANIONS, cationTests: CATION_TESTS, anionTests: ANION_TESTS,
  shelf: [...REAGENTS, PERMANGANATE, ACOH], shelfPitch: 0.185, analyse, advice, rowExtra,
});
export const { BOTTLES, ORDER, saltOfBottle, REAGENT, CFG, doneTo, statusOf, runTests, identity, modelEvidence } = engine;
export {
  SAMPLE, osContent, limeContent, sampleOf, TUBE_IDS, flameNow, activeOf, tubeOf, limeWaterTest, advance,
  observe, describe, describeSolids, describeSolution, mixLayer, degas,
} from '../../../../../shared/saltbench/createSaltEngine.js';
