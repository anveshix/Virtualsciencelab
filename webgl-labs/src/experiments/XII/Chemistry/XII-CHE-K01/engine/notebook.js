/**
 * What XII-CHE-K01's notebook says about how the tests were done, and what the bench says about an answer once it is given. Pure functions of the log and of the answer — they never look at
 * which salt is in the bottle, so neither the notes nor the advice can give the answer away: a student who names chloride with no permanganate test is told that oxalate is not excluded,
 * whether or not it is chloride.
 *
 * The permanganate test for oxalate is the one that goes wrong in practice (the sheet's sources of error): done cold it is too slow to show, done without acid the reaction does not go,
 * and a student who stops at "no gas with acid" takes oxalate for sulfate, chloride or nitrate.
 */
import { analyseKinds } from '../../../../../shared/saltbench/createSaltEngine.js';

const ACIDS = ['h2so4', 'hcl', 'hno3'];
export const WARM_C = 60;
const dosed = (r, id) => (r.doses?.[id] ?? 0) > 0;
const acidified = (r) => ACIDS.some((id) => dosed(r, id));
const warm = (r) => (r.tempC ?? 25) >= WARM_C;
/**
 * What the line was written from, besides the words: how much of the permanganate dosed is still in the tube (0–1; null if none was dosed — the colour, as the number behind it), and
 * how long ago the last addition went in.
 */
const KMNO4_MMOL_PER_DROP = 0.05 * 0.02;
export const rowExtra = (tube, ctx) => {
  const drops = tube.doses?.kmno4 ?? 0;
  return {
    mnLeft: drops > 0 ? Math.min(1, (tube.content.mmol.MnO4 ?? 0) / (drops * KMNO4_MMOL_PER_DROP)) : null,
    sinceDose: tube.doseAt > -1e5 && ctx?.elapsed !== undefined ? Math.max(0, Math.round(ctx.elapsed - tube.doseAt)) : null,
  };
};
const GONE = 0.05;
const SOON_S = 20;

export function analyse(log) {
  const base = analyseKinds(log);
  const mn = log.filter((r) => dosed(r, 'kmno4'));
  const proper = mn.filter((r) => acidified(r) && warm(r));
  const gone = proper.filter((r) => (r.mnLeft ?? 1) < GONE);
  const ca = log.filter((r) => dosed(r, 'cacl2') && dosed(r, 'acoh'));
  const caStays = ca.filter((r) => /precipitate/.test(r.observation ?? ''));
  const fizz = log.filter((r) => ACIDS.concat('acoh').some((id) => dosed(r, id)) && /bubbles/.test(r.observation ?? ''));
  const notes = [];
  if (proper.length === 0) {
    const bare = mn.filter((r) => !acidified(r)); const cold = mn.filter((r) => acidified(r) && !warm(r));
    if (bare.length > 0) notes.push('Permanganate with no acid added: oxalate does not reduce it in neutral solution, so “no change” proves nothing. Acidify first.');
    if (cold.length > 0) notes.push(`Permanganate tried at ${Math.min(...cold.map((r) => r.tempC ?? 25))} °C: oxalate reduces it only slowly in the cold, so “no change” proves nothing. Warm the tube first.`);
  }
  const soon = proper.filter((r) => (r.mnLeft ?? 0) >= 0.95 && (r.sinceDose ?? 1e9) < SOON_S);
  if (soon.length > 0 && gone.length === 0) notes.push(`Permanganate recorded ${Math.min(...soon.map((r) => r.sinceDose))} s after it went in: a warm tube may need longer than that to show anything. Look again before you write it down.`);
  return { ...base, mn: { tried: mn.length, proper: proper.length, gone: gone.length }, ca: { tried: ca.length, stays: caStays.length }, fizz: fizz.length, notes };
}

/** What to say about an answer, given the notebook and nothing else (`result` says only whether the answer was right). */
export function advice({ analysis, answer, result }) {
  const a = analysis; const out = [];
  const proved = a.mn.gone > 0 || a.ca.stays > 0;
  const tested = a.mn.proper > 0 || a.ca.tried > 0;
  const quiet = ['so4', 'cl', 'no3'].includes(answer.anion);
  if (quiet && a.mn.tried > 0 && a.mn.proper === 0 && a.ca.tried === 0) {
    out.push('Your permanganate test was not done as the test needs: acidified and warm. “No change” from it excludes nothing.');
  } else if (quiet && !tested) {
    out.push('Oxalate gives no gas with dilute acid, so it passes for sulfate, chloride or nitrate until it is looked for. Nothing in your notebook excludes it: warm acidified permanganate, or calcium chloride and then acetic acid, would.');
  }
  if (answer.anion === 'ox') {
    if (!proved) out.push(result.okA ? 'Oxalate is right, but nothing in your notebook shows it: no decolourised warm permanganate, no calcium precipitate that stays in acetic acid. Was it a guess?' : 'Nothing in your notebook decolourised warm acidified permanganate or left a calcium precipitate in acetic acid. What is your evidence for oxalate?');
    else if (!result.okA) out.push('Something that decolourised warm acidified permanganate is in your notebook, but permanganate is reduced by more than oxalate. What else do you know about the anion?');
  }
  if (answer.anion === 'co3' && a.fizz === 0) out.push(result.okA ? 'Carbonate is right, but your notebook has no effervescence with acid. Was it a guess?' : 'There is no effervescence with acid in your notebook, and carbonate gives it.');
  return out;
}
