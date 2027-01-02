/** The scene of XII-CHE-H01: the shared organic-tests bench (shared/organic/createOrganicScene.jsx) on this lab's store and engine. */
import { createOrganicScene } from '../../../../../shared/organic/createOrganicScene.jsx';
import { useOrganic } from '../engine/useOrganic.js';
import { engine } from '../engine/organic.js';

export const OrganicBench = createOrganicScene({ useStore: useOrganic, engine });
export default OrganicBench;
