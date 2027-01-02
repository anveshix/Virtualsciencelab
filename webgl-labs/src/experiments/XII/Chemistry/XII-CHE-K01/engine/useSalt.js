/** The store of XII-CHE-K01: the shared salt bench (shared/saltbench) on this lab's bottles and its notebook. */
import { createSaltStore } from '../../../../../shared/saltbench/createSaltStore.js';
import { engine } from './salt.js';

export const useSalt = createSaltStore(engine);
