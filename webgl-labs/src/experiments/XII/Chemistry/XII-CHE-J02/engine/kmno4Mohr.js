/**
 * XII-CHE-J02 — the strength of a potassium permanganate solution, by titration against standard Mohr's salt.
 * The bench is the shared permanganate kit; this file says what is in the flask and what is in the burette.
 *
 * MnO₄⁻ + 8 H⁺ + 5 Fe²⁺ → Mn²⁺ + 5 Fe³⁺ + 4 H₂O: one electron from each Fe²⁺, five from permanganate's five.
 * The reaction is instant in the cold; the flask goes pale green → yellow (Fe³⁺) → a tinge of pink. In hydrochloric
 * acid some permanganate oxidises chloride as well, which is induced by the iron and costs about 6 % more titrant.
 * The bottle marked "about N/10" holds 0.02043 M (0.1022 N).
 */
import { createPermanganate } from '../../../../../shared/permanganate/createPermanganate.js';

export const KMNO4_M = 0.02043;

export const CFG = {
  code: 'XII-CHE-J02',
  title: 'Molarity of KMnO₄ against standard Mohr’s salt',
  subtitle: 'CBSE Class XII · Redox titration · permanganate in the burette, Mohr’s salt and dilute H₂SO₄ in the flask — cold, and the end point is a tinge on a yellow flask',
  reductant: 'mohr',
  flask: { short: 'Mohr’s salt' },
  titrant: { label: 'KMnO₄', nominal: 'N/10 (0.02 M)', trueM: KMNO4_M },
  standard: { default: 0.1, min: 0.02, max: 0.2, note: 'Mohr’s salt, FeSO₄·(NH₄)₂SO₄·6H₂O, is a primary standard: N is its molarity (39.2 g/L is 0.1 N).' },
  analyteMl: { default: 20, min: 10, max: 25, note: 'Pipetted into a 250 mL conical flask.' },
  defaultAcid: 'h2so4',
  acidNote: 'Sulphuric acid keeps the iron from hydrolysing and gives permanganate its eight H⁺. Hydrochloric acid brings chloride, which permanganate can oxidise.',
  heatNote: 'Fe²⁺ reacts at once in the cold: no warming. A hot flask loses Fe²⁺ to the air.',
  readyText: 'Pipette in, acidify with dilute H₂SO₄. Clear the air from the tip, read the burette at its upper rim and note the initial reading — then add permanganate, swirling.',
  titratingText: 'Each drop fades at once, so the flask goes yellow as Fe²⁺ becomes Fe³⁺. Slow down when it takes longer.',
  resultHint: 'N₁V₁ = N₂V₂ with the mean of the concordant titres; M = N/5 since MnO₄⁻ takes five electrons.',
  tableEmpty: 'Note the initial reading, titrate to a pink tinge that lasts half a minute, note the final reading. Repeat with fresh flasks until two or three titres agree within 0.2 mL.',
  seed: 20270112,
};

export const { useStore: useKmno4Mohr, engine: ENGINE } = createPermanganate(CFG);
