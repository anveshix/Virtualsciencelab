/**
 * XI-CHE-F01 — one cation and one anion in a given salt, found by tests. What is written here is what is on this bench and nothing else: the eight bottles, the ions a student may name,
 * and the tests that show each of them. The bench — the tubes, the shelf, the notebook, the status line, the model evidence — is shared/saltbench, which is also the bench of XII-CHE-K01.
 *
 * Eight bottles, each holding a salt whose name is not on the label. The identity of the salt is used in exactly one place — the contents of the tube.
 */
import { createSaltEngine } from '../../../../../shared/saltbench/createSaltEngine.js';

export { CATIONS, ANIONS, CATION_TESTS, ANION_TESTS } from '../../../../../shared/saltbench/standard.js';
import { CATIONS, ANIONS, CATION_TESTS, ANION_TESTS } from '../../../../../shared/saltbench/standard.js';

/** `per`: amount of each component per formula unit; `catKey`: the component that counts the cations. */
export const SALTS = [
  { id: 'cuso4', M: 249.68, formula: 'CuSO₄·5H₂O', name: 'copper(II) sulfate', cation: 'cu2', anion: 'so4', per: { Cu: 1, SO4: 1 }, catKey: 'Cu', look: 'blue crystals', hex: '#3d85d8', form: 'transparent blue crystals' },
  { id: 'fecl3', M: 270.3, formula: 'FeCl₃·6H₂O', name: 'iron(III) chloride', cation: 'fe3', anion: 'cl', per: { Fe: 1, Cl: 3 }, catKey: 'Fe', look: 'yellow-brown lumps', hex: '#b9863a', form: 'damp yellow-brown lumps that fume faintly in moist air', acid: { Cl: 0.1 } },
  { id: 'znso4', M: 287.56, formula: 'ZnSO₄·7H₂O', name: 'zinc sulfate', cation: 'zn2', anion: 'so4', per: { Zn: 1, SO4: 1 }, catKey: 'Zn', look: 'colourless crystals', hex: '#eef2f4', form: 'small colourless crystals' },
  { id: 'cano32', M: 236.15, formula: 'Ca(NO₃)₂·4H₂O', name: 'calcium nitrate', cation: 'ca2', anion: 'no3', per: { Ca: 1, NO3: 2 }, catKey: 'Ca', look: 'white crystals', hex: '#f4f4f1', form: 'white crystals that go damp in the air' },
  { id: 'pbno32', M: 331.2, formula: 'Pb(NO₃)₂', name: 'lead(II) nitrate', cation: 'pb2', anion: 'no3', per: { Pb: 1, NO3: 2 }, catKey: 'Pb', look: 'white crystals', hex: '#f6f6f3', form: 'dense white crystals' },
  { id: 'nh42co3', M: 96.09, formula: '(NH₄)₂CO₃', name: 'ammonium carbonate', cation: 'nh4', anion: 'co3', per: { NH3: 2, CO3: 1 }, catKey: 'NH3', look: 'white lumps', hex: '#f5f5f2', form: 'white lumps with a faint smell of ammonia' },
  { id: 'bacl2', M: 244.26, formula: 'BaCl₂·2H₂O', name: 'barium chloride', cation: 'ba2', anion: 'cl', per: { Ba: 1, Cl: 2 }, catKey: 'Ba', look: 'white crystals', hex: '#f7f7f5', form: 'white crystalline plates' },
  { id: 'al2so43', M: 666.43, formula: 'Al₂(SO₄)₃·18H₂O', name: 'aluminium sulfate', cation: 'al3', anion: 'so4', per: { Al: 2, SO4: 3 }, catKey: 'Al', look: 'white crystalline lumps', hex: '#f3f4f4', form: 'white crystalline lumps' },
];

export const engine = createSaltEngine({ salts: SALTS, seed: 20260, cations: CATIONS, anions: ANIONS, cationTests: CATION_TESTS, anionTests: ANION_TESTS });
export const { BOTTLES, ORDER, saltOfBottle, REAGENT, CFG, doneTo, statusOf, runTests, identity, modelEvidence } = engine;
export {
  OS_ML, OS_M, osContent, limeContent, SAMPLE, PINCH_MG, sampleOf, DROP_ML, TUBE_IDS, observationText, analyseKinds as analyse, FLAME_SECONDS, flameNow, activeOf, tubeOf, limeWaterTest,
  observe, describe, describeSolids, describeSolution, mixLayer, degas, TUBE_MAX_ML,
} from '../../../../../shared/saltbench/createSaltEngine.js';
