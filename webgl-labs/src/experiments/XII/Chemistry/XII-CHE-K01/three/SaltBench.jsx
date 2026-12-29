/** The scene of XII-CHE-K01: the shared salt-analysis bench (shared/saltbench/createSaltScene.jsx) on this lab's store and engine. */
import { createSaltScene } from '../../../../../shared/saltbench/createSaltScene.jsx';
import { useSalt } from '../engine/useSalt.js';
import { engine } from '../engine/salt.js';

export const SaltBench = createSaltScene({ useStore: useSalt, engine });
export default SaltBench;
