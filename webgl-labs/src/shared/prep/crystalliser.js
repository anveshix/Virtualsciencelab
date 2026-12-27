/**
 * crystalliser.js — a salt coming out of solution, for every bench that makes one. Pure: no React, no three, no store,
 * no clock (time is the `dt` it is stepped with).
 *
 * It is the engine of XI-CHE-B03 (nucleation integrated rather than triggered, surface-limited growth, mass balance with
 * the water of crystallisation) generalised in one way: the solid may be a DOUBLE SALT or any other salt of several ions,
 * so what decides whether it comes out is the ION PRODUCT, not a single concentration.
 *
 *   IP = Π (nᵢ/W)^νᵢ      nᵢ mol of ion i still dissolved, W kg of water that is not locked in crystal, νᵢ its coefficient
 *   Kₛₚ(T) = Π (νᵢ m)^νᵢ   m the molality of the saturated solution in pure water at T (a handbook number)
 *   S = (IP/Kₛₚ)^(1/Σν)    the supersaturation ratio nucleation and growth work with
 *
 * so an excess of one ion LOWERS what stays in solution (the common-ion effect) with no further rule, and a salt with one
 * ion (νᵢ = 1) reduces to B03's  S = dissolved/saturated  exactly (shared/prep/verify.mjs holds the two to each other).
 *
 * Mass balance. A crystal that comes down as a hydrate takes `hydrate` mol of water per mol out of the solvent, so the
 * liquor it leaves behind is stronger than a count of dissolved salt says:  W = W₀ − h·N  with h = 0.018015·hydrate kg/mol.
 */
import {
  NUCLEATION_PREFACTOR, NUCLEATION_B, GROWTH_SECONDS, GROWTH_COEFFICIENT, OCCLUSION_AT_1MM,
} from '../../experiments/XI/Chemistry/XI-CHE-B03/engine/solutes.js';

export { NUCLEATION_PREFACTOR, NUCLEATION_B, GROWTH_SECONDS, GROWTH_COEFFICIENT, OCCLUSION_AT_1MM };

export const KG_PER_MOL_WATER = 0.018015;

/**
 * A crystallising salt, as data:
 *   ions      [{ id, nu }]   what one formula unit gives in solution
 *   hydrate   mol of water in the crystal per formula unit
 *   M         g/mol of the crystal (with its water)       Manh   g/mol without it
 *   density   g/cm³ of the crystal
 *   mSat(tC)  molality (mol per kg of water that is not in a crystal) of the solution saturated at tC in pure water
 */
export const nuTotal = (solute) => solute.ions.reduce((a, i) => a + i.nu, 0);
export const hydrateKg = (solute) => solute.hydrate * KG_PER_MOL_WATER;

/** The solubility product in molality units, from the saturated molality: Π (νᵢ m)^νᵢ. */
export function ksp(solute, tC) {
  const m = solute.mSat(tC);
  let k = 1;
  for (const { nu } of solute.ions) k *= (nu * m) ** nu;
  return k;
}

/** Free water, kg, with `nC` mol of crystal out of `W0` kg of total water. */
export const freeWater = (solute, W0, nC) => W0 - hydrateKg(solute) * nC;

/** Ion product of what is dissolved: `tot[id]` mol of each ion (dissolved + in crystal), `nC` mol of crystal, `W0` kg of total water. */
export function ionProduct(solute, tot, W0, nC) {
  const W = freeWater(solute, W0, nC);
  if (W <= 1e-9) return Infinity;
  let ip = 1;
  for (const { id, nu } of solute.ions) {
    const n = tot[id] - nu * nC;
    if (n <= 0) return 0;
    ip *= (n / W) ** nu;
  }
  return ip;
}

/** Supersaturation ratio S = (IP/Ksp)^(1/Σν) of the liquor as it stands. */
export function supersaturation(solute, tot, W0, nC, tC) {
  const k = ksp(solute, tC);
  const ip = ionProduct(solute, tot, W0, nC);
  if (!Number.isFinite(ip)) return Infinity;
  return k > 0 ? (ip / k) ** (1 / nuTotal(solute)) : 0;
}

/** The most crystal there can be: until one ion has run out, or the water has all gone into it. */
export function maxCrystals(solute, tot, W0) {
  let n = W0 / Math.max(hydrateKg(solute), 1e-12);
  for (const { id, nu } of solute.ions) n = Math.min(n, tot[id] / nu);
  return Math.max(0, n);
}

/**
 * The amount of crystal (mol) there would be if the solution came to equilibrium at tC — bisected, because IP falls monotonically as crystal forms.
 * Zero when the solution is still unsaturated with no crystal at all.
 */
export function equilibriumCrystals(solute, tot, W0, tC) {
  const k = ksp(solute, tC);
  if (ionProduct(solute, tot, W0, 0) <= k) return 0;
  let lo = 0; let hi = maxCrystals(solute, tot, W0) * (1 - 1e-12);
  for (let i = 0; i < 80; i += 1) {
    const mid = 0.5 * (lo + hi);
    if (ionProduct(solute, tot, W0, mid) > k) lo = mid; else hi = mid;
  }
  return 0.5 * (lo + hi);
}

/** The temperature at which the solution as it stands, with no crystal in it, is exactly saturated. Bisected on [lo, hi]. */
export function saturationTemperatureC(solute, tot, W0, lo = -5, hi = 105) {
  const above = (t) => ionProduct(solute, tot, W0, 0) > ksp(solute, t);
  if (!above(lo)) return lo;
  if (above(hi)) return hi;
  let a = lo; let b = hi;
  for (let i = 0; i < 60; i += 1) { const mid = 0.5 * (a + b); if (above(mid)) a = mid; else b = mid; }
  return 0.5 * (a + b);
}

/** A fresh crystalliser state. `tot`: mol of each ion put in; `W0`: kg of water in all (what was added and what the reagents brought). */
export const newCrystals = (tot, W0, nC = 0, nuclei = 0, seeded = false) => ({ tot: { ...tot }, W0, nC, nuclei, seeded });

/** Mean crystal size, mm: the mass that has come down shared between the nuclei, cube-rooted. */
export function meanSizeMm(solute, nC, nuclei) {
  if (nuclei < 1 || nC <= 0) return 0;
  const volume = (nC * solute.M) / solute.density / nuclei;       // cm³ per crystal
  return Math.cbrt(volume) * 10;
}

/** Mother liquor trapped in and on the crystals, as a fraction of their mass: it goes as the surface, so as 1/size. */
export const occlusionFraction = (sizeMm) => (sizeMm > 0 ? Math.min(0.30, OCCLUSION_AT_1MM / Math.max(sizeMm, 0.02)) : 0);

/**
 * Advance by dt seconds (a few seconds at most per call, so that nucleation, which is exponential in 1/ln²S, does not inherit the step).
 * `tC` is the temperature of the liquor for the step; `B` the nucleation barrier (a scratched glass rod lowers it). Returns a NEW state.
 */
export function stepCrystals(st, solute, tC, dt, { B = NUCLEATION_B } = {}) {
  const { tot, W0 } = st;
  let { nC, nuclei, seeded } = st;
  const S = supersaturation(solute, tot, W0, nC, tC);
  if (S > 1.0005) {
    const lnS = Math.log(Number.isFinite(S) ? S : 50);
    const J = NUCLEATION_PREFACTOR * Math.exp(-B / (lnS * lnS));
    const W = freeWater(solute, W0, nC);
    const dissolvedFormula = Math.max(0, Math.min(...solute.ions.map(({ id, nu }) => (tot[id] - nu * nC) / nu)));
    const solutionKg = W + (dissolvedFormula * solute.Manh) / 1000;
    nuclei += J * solutionKg * dt;
    if (seeded && nuclei < 1) nuclei = 1;
    if (nuclei >= 1) {
      seeded = true;
      /* Growth is surface-limited:  dm/dt = k_g·A·(S − 1),  A = 6 N^⅓ V^⅔  (B03 explains why this closes the loop). */
      const volumeCm3 = Math.max((nC * solute.M) / solute.density, nuclei * 1e-11);
      const areaCm2 = 6 * Math.cbrt(nuclei) * volumeCm3 ** (2 / 3);
      const excess = equilibriumCrystals(solute, tot, W0, tC) - nC;
      if (excess > 0) nC += Math.min(excess, (GROWTH_COEFFICIENT * areaCm2 * (Math.min(S, 50) - 1) * dt) / solute.M);
    }
  } else if (nC > 0 && S < 1) {
    /* Warmed back up, what has come down redissolves. */
    const room = nC - equilibriumCrystals(solute, tot, W0, tC);
    if (room > 0) nC -= Math.min(nC, (room / GROWTH_SECONDS) * dt);
    /* Once the last crystal has gone, so have the seeds: a clear solution has no memory of the crystals that were in it. */
    if (nC < 1e-9) { nC = 0; nuclei = 0; seeded = false; }
  }
  return { tot, W0, nC, nuclei, seeded };
}

/** Run `seconds` at a fixed temperature in steps of at most 2 s. */
export function holdCrystals(st, solute, tC, seconds) {
  let s = st; let left = seconds;
  while (left > 1e-9) { const h = Math.min(2, left); s = stepCrystals(s, solute, tC, h); left -= h; }
  return s;
}
