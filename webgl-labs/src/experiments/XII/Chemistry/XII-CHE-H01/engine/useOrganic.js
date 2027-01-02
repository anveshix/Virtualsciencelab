/** The store of XII-CHE-H01: the shared organic bench (shared/organic) on this lab's bottles and its notebook. */
import { createOrganicStore } from '../../../../../shared/organic/createOrganicStore.js';
import { engine } from './organic.js';

export const useOrganic = createOrganicStore(engine);
