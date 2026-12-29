/** The engine of XII-CHE-I01: the shared organic-tests bench (shared/organic) on this lab's eight food samples and its eight tests, with an answer that is a yes or no for each constituent. */
import { createOrganicEngine } from '../../../../../shared/organic/createOrganicEngine.js';
import { TESTS, EXPECT, PARTS, TRUTH, BOTTLE_IDS, SHELF } from './tests.js';

export const SEED = 0x1d01;

/**
 * What the notebook says about an answer, from the student's own rows and never from what is in the bottle: a constituent that is said to be there needs a conclusive positive; one said to
 * be absent needs a conclusive negative (or at least a test that was run); a positive row that the answer ignores is pointed out.
 */
function advice({ evidence, answer, result, TEST, plural }) {
  const rowsOf = (id) => evidence.filter((r) => r.kind === id);
  const names = (p) => p.tests.map((id) => TEST[id].name).join(' or ');
  const seen = (p) => ({ pos: p.tests.find((id) => rowsOf(id).some((r) => r.positive === true)), neg: p.tests.find((id) => rowsOf(id).some((r) => r.positive === false)) });
  const out = []; const untested = [];                                                                              // [priority, line]: a row that clashes with the answer first, then what is unproved
  for (const p of PARTS) {
    const said = answer?.[p.id]; const { pos, neg } = seen(p);
    if (said === 'yes' && !pos) out.push(neg ? [0, `Your row for “${TEST[neg].name}” is negative, so nothing in your notebook supports ${p.label}.`] : [2, `Nothing in your notebook tests for ${p.label}: run ${names(p)}.`]);
    else if (said === 'no' && pos) out.push([0, `Your row for “${TEST[pos].name}” is positive, which points to ${p.label}.`]);
    else if (said === 'no' && !neg) untested.push(`${p.label} (${names(p)})`);
  }
  if (untested.length) out.push([3, `Said to be absent but never tested, so not shown to be absent: ${untested.join('; ')}.`]);
  if (!result.ok && answer?.carb === 'no' && (answer.reducing === 'yes' || answer.starch === 'yes')) out.push([1, 'A reducing sugar, and starch, are carbohydrates.']);
  const lines = out.sort((a, b) => a[0] - b[0]).map((o) => o[1]);
  if (result.ok && evidence.length < 3) lines.push(`Only ${plural(evidence.length, 'conclusive test')} ${evidence.length === 1 ? 'stands' : 'stand'} behind this: a conclusion rests on several lines of evidence.`);
  return lines.slice(0, 3);
}

export const engine = createOrganicEngine({
  bottles: BOTTLE_IDS, seed: SEED, expect: EXPECT, tests: TESTS, shelf: SHELF, flame: true, paper: true, shelfPitch: 0.2,
  grading: { parts: PARTS, truth: TRUTH, advice },
});
export const { BOTTLES, ORDER, compoundIdOfBottle, compoundOfBottle, runStandard, modelEvidence, TEST } = engine;
export { TESTS, EXPECT, PARTS, TRUTH, BOTTLE_IDS };
