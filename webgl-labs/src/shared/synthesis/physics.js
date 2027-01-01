/** Getting the product out and judging it: pour, filter and wash, recrystallise, melting range. Pure. Masses g, volumes mL. */
import { washDisplacement } from '../prep/isolation.js';
import { solubility } from './recipes.js';

export const QUENCH_ML = 200;
const total = (x) => x.product + x.byproduct + x.start + x.tar + x.acid;
export const mass = (x) => total(x) + x.moisture;

const keepFraction = (x, f) => ({ ...x, product: x.product * f, byproduct: x.byproduct * f, start: x.start * f, tar: x.tar * f, acid: x.acid * f });
/** Poured into ice water: the product comes down (a little stays dissolved). */
export function pour(recipe, y) {
  const c = recipe.crude(y);
  const lost = Math.min(c.product, (solubility(recipe.water, 5) * QUENCH_ML) / 100);
  return { ...c, product: c.product - lost, moisture: 0 };
}
export function filterAndWash(recipe, solid, washMl) {
  const dryMass = total(solid);
  const liquorMl = Math.max(0.5, dryMass * 0.6);
  const removed = washDisplacement(washMl, liquorMl);
  const dissolved = Math.min(solid.product, (solubility(recipe.water, 5) * washMl) / 100);
  const washed = { ...solid, acid: solid.acid * (1 - removed), start: solid.start * (1 - 0.35 * removed), product: solid.product - dissolved };
  const out = keepFraction(washed, 1 - recipe.losses.filter);                          // stuck to the glass, lost through the paper
  return { ...out, moisture: 0.4 * total(out) };
}
export const dry = (solid, dt, tau) => ({ ...solid, moisture: solid.moisture * Math.exp(-dt / tau) });

/** Dissolve in `ml` of hot solvent, filter hot, cool, collect. */
export function recrystallise(recipe, solid, ml, cooling) {
  const { points, hot } = recipe.solvent;
  const sHot = solubility(points, hot); const sCold = solubility(points, cooling === 'ice' ? 2 : 22);
  const dissolved = Math.min(solid.product, (sHot * ml) / 100);
  const needed = (solid.product / sHot) * 100;
  const crystals = Math.max(0, dissolved - (sCold * ml) / 100);
  const crowd = Math.max(0, 1 - ml / Math.max(1e-6, needed * 1.3));
  const keep = (cooling === 'ice' ? 0.2 : 0.07) * (1 + 2 * crowd);
  const share = solid.product > 0 ? crystals / solid.product : 0;
  const next = keepFraction({ product: crystals, byproduct: solid.byproduct * keep * share, start: solid.start * keep * share, tar: solid.tar * 0.2 * share, acid: 0, moisture: 0 }, 1 - recipe.losses.recryst);
  return { solid: { ...next, moisture: 0.35 * total(next) }, undissolved: needed > ml, excess: ml > 2.2 * needed && ml > recipe.solvent.min };
}

/** Percentage impurity (dry basis), moisture, and the temperatures between which the sample melts. */
export function meltingRange(recipe, solid) {
  const dryMass = total(solid);
  const w = dryMass > 0 ? (100 * (dryMass - solid.product)) / dryMass : 100;
  const wet = mass(solid) > 0 ? (100 * solid.moisture) / mass(solid) : 0;
  const drop = Math.min(45, 0.55 * w + 0.35 * wet);
  const onset = recipe.product.mp - drop - 0.6 - 0.1 * Math.min(w, 30);
  return { impurity: w, wet, onset, end: recipe.product.mp - 0.55 * drop + 0.4 };
}
export const RATES = { fast: 20, slow: 2 };                // K per minute
/** Bath, thermometer bulb and capillary, each lagging the one before. */
export function heatTube(s, dt) {
  const bath = s.mpt === 'heating' ? s.mpBath + (RATES[s.rate] * dt) / 60 : 25 + (s.mpBath - 25) * Math.exp(-dt / 300);
  const lag = (from, tau) => bath + (from - bath) * Math.exp(-dt / tau);
  return { mpBath: Math.min(300, bath), thermo: lag(s.thermo, 8), capT: lag(s.capT, 14) };
}
