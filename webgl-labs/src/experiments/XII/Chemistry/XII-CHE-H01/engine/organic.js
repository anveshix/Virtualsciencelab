/** The engine of XII-CHE-H01: the shared organic-tests bench (shared/organic) on this lab's ten bottles, its eight classes and its eleven tests. */
import { createOrganicEngine } from '../../../../../shared/organic/createOrganicEngine.js';
import { TESTS, EXPECT, CLASSES, CLASS_OF, BOTTLE_IDS, SHELF } from './tests.js';

export const SEED = 0x4813;
export const engine = createOrganicEngine({ bottles: BOTTLE_IDS, seed: SEED, classes: CLASSES, classOf: CLASS_OF, expect: EXPECT, tests: TESTS, shelf: SHELF });
export const { BOTTLES, ORDER, compoundIdOfBottle, compoundOfBottle, classOfBottle, runStandard, modelEvidence, TEST } = engine;
export { TESTS, EXPECT, CLASSES, CLASS_OF, BOTTLE_IDS };
