/** The scene of XII-CHE-I01: the shared organic-tests bench (shared/organic/createOrganicScene.jsx) with a burner and a strip of filter paper. */
import { createOrganicScene } from '../../../../../shared/organic/createOrganicScene.jsx';
import { useOrganic } from '../engine/useOrganic.js';
import { engine } from '../engine/organic.js';

export const OrganicBench = createOrganicScene({ useStore: useOrganic, engine });
export default OrganicBench;
