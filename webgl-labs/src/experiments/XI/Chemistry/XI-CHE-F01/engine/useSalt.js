/** The store of XI-CHE-F01: the shared salt bench (shared/saltbench) on this lab's bottles. */
import { createSaltStore } from '../../../../../shared/saltbench/createSaltStore.js';
import { engine } from './salt.js';

export const useSalt = createSaltStore(engine);
export { limeWaterTest, observationText } from '../../../../../shared/saltbench/createSaltEngine.js';
export { modelEvidence, identity } from './salt.js';
