/**
 * XII-CHE-J01 — the strength of a potassium permanganate solution, by titration against standard oxalic acid.
 * The bench is the shared permanganate kit; this file says what is in the flask and what is in the burette.
 *
 * 2 MnO₄⁻ + 5 H₂C₂O₄ + 6 H⁺ → 2 Mn²⁺ + 10 CO₂ + 8 H₂O. The bottle marked "about N/10" holds 0.01958 M (0.0979 N):
 * permanganate is no primary standard — it takes up organic matter from the water and light takes it down — and
 * that is the number the student is there to find. The reaction is slow when cold and speeds up as Mn²⁺ builds
 * (autocatalysis), so the flask is warmed to 60–70 °C; hotter, and the oxalic acid decomposes.
 */
import { createPermanganate } from '../../../../../shared/permanganate/createPermanganate.js';

export const KMNO4_M = 0.01958;

export const CFG = {
  code: 'XII-CHE-J01',
  title: 'Molarity of KMnO₄ against standard oxalic acid',
  subtitle: 'CBSE Class XII · Redox titration · permanganate in the burette, oxalic acid and dilute H₂SO₄ in the flask — warm it, call the end point by eye',
  reductant: 'oxalic',
  flask: { short: 'oxalic acid' },
  titrant: { label: 'KMnO₄', nominal: 'N/10 (0.02 M)', trueM: KMNO4_M },
  standard: { default: 0.1, min: 0.02, max: 0.2, note: 'The standard you made in E02. A stronger acid or a bigger portion needs more permanganate — and the burette holds 50 mL.' },
  analyteMl: { default: 20, min: 10, max: 25, note: 'Pipetted into a 250 mL conical flask.' },
  defaultAcid: 'h2so4',
  acidNote: 'Permanganate is reduced to Mn²⁺ only in strong acid. Sulphuric is the one that takes no part itself.',
  heatNote: 'Oxalate and permanganate react slowly in the cold: warm the flask to 60–70 °C. It cools while you titrate.',
  readyText: 'Pipette in, acidify, warm the flask to 60–70 °C. Clear the air from the tip, read the burette at its upper rim and note the initial reading — then add permanganate, drop by drop at first.',
  titratingText: 'Swirl after each addition. Wait for the pink to go before the next drop — the first ones fade slowly, then quickly.',
  resultHint: 'N₁V₁ = N₂V₂ with the mean of the concordant titres; M = N/5 since MnO₄⁻ takes five electrons.',
  tableEmpty: 'Note the initial reading, titrate to a pale pink that lasts half a minute, note the final reading. Repeat with fresh flasks until two or three titres agree within 0.2 mL.',
  seed: 20270105,
};

export const { useStore: useKmno4Oxalic, engine: ENGINE } = createPermanganate(CFG);
