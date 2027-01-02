/**
 * The interface for XII-CHE-H01, as data: the shared organic-tests spec (shared/organic/makeOrganicSpec.jsx) with this lab's words. SpecHUD renders it and the generic render check
 * sweeps every control in it.
 */
import { makeOrganicSpec } from '../../../../shared/organic/makeOrganicSpec.jsx';
import { useOrganic } from './engine/useOrganic.js';
import { engine } from './engine/organic.js';
import { OrganicBench } from './three/OrganicBench.jsx';

export const spec = makeOrganicSpec({
  code: 'XII-CHE-H01',
  title: 'Functional groups (Class XII): ten unknown liquids',
  subtitle: 'CBSE Class XII · Tests for unsaturation, alcohol, phenol, aldehyde, ketone, carboxylic acid and amine · rates, pH, partition and colour solved from what is in the tube',
  engine,
  store: useOrganic,
  Scene: OrganicBench,
  classNote: 'Name the group, then check. Alkenes, phenols, aldehydes and anilines all decolourise bromine water or Baeyer’s reagent, so one test is never enough.',
});
export default spec;
