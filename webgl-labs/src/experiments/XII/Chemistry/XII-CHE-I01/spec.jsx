/**
 * The interface for XII-CHE-I01, as data: the shared organic-tests spec (shared/organic/makeOrganicSpec.jsx) with this lab's words. SpecHUD renders it and the generic render check
 * sweeps every control in it.
 */
import { makeOrganicSpec } from '../../../../shared/organic/makeOrganicSpec.jsx';
import { useOrganic } from './engine/useOrganic.js';
import { engine } from './engine/organic.js';
import { OrganicBench } from './three/OrganicBench.jsx';

export const spec = makeOrganicSpec({
  code: 'XII-CHE-I01',
  title: 'Carbohydrates, fats and proteins (Class XII): eight food samples',
  subtitle: 'CBSE Class XII · Molisch, Fehling’s (before and after boiling with acid), iodine, grease spot, acrolein, biuret and xanthoproteic tests · every colour, ring, precipitate and fume solved from what is in the tube',
  engine,
  store: useOrganic,
  Scene: OrganicBench,
  answerLabel: 'What the bottle contains',
  classNote: 'Say present or absent for each constituent, then check. Absence needs a negative test: a constituent you never tested for is not shown to be absent.',
});
export default spec;
