/**
 * The interface for XI-CHE-F01, as data: the shared salt-analysis spec (shared/saltbench/makeSaltSpec.jsx) with this lab's words. SpecHUD renders it and the generic render check
 * sweeps every control in it.
 */
import { makeSaltSpec } from '../../../../shared/saltbench/makeSaltSpec.jsx';
import { useSalt } from './engine/useSalt.js';
import { engine } from './engine/salt.js';
import { SaltBench } from './three/SaltBench.jsx';

export const spec = makeSaltSpec({
  code: 'XI-CHE-F01',
  title: 'Salt analysis: one cation and one anion',
  subtitle: 'CBSE Class XI · Qualitative analysis · every precipitate, colour and gas is solved from the ions in the tube; the flame is an emission spectrum',
  engine,
  store: useSalt,
  Scene: SaltBench,
});
export default spec;
