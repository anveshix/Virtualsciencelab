/**
 * XII-CHE-F01 — ferrous ammonium sulphate (Mohr's salt), made from FeSO₄·7H₂O and (NH₄)₂SO₄. Pure: no React, no three, no store (the store is useMohr.js).
 *
 *   FeSO₄·7H₂O + (NH₄)₂SO₄ → FeSO₄·(NH₄)₂SO₄·6H₂O + H₂O
 *
 * Nothing about the yield is written down. What a dish holds is a number of moles of each ion, a mass of water and a temperature; a bath under it
 * warms and evaporates it (shared/prep/thermal.js); the double salt comes out of it when the ION PRODUCT of Fe²⁺, NH₄⁺ and SO₄²⁻ passes its solubility product
 * (shared/prep/crystalliser.js: nucleation integrated, growth limited by surface, the water of crystallisation taken out of the solvent), so an excess of
 * ammonium sulphate lowers what stays dissolved and the crystals are as many and as big as the cooling lets them be. Iron(II) is slowly oxidised by
 * the air, faster hot and very much faster without acid (the rate falls as ([H⁺] + 10⁻⁴)⁻², the form of Stumm and Lee's law for Fe(II) autoxidation; its
 * size is set so that an unacidified dish held on the bath for three quarters of an hour loses a quarter of its iron), and the iron(III) it makes is
 * precipitated as a yellow-brown basic sulphate unless the liquor is acid enough to hold it. The mother liquor that stays on the crystals, what a wash
 * does to it and to them, and what an oven does to the water of crystallisation are in `isolate`.
 */
import {
  newCrystals, stepCrystals, supersaturation, equilibriumCrystals, ionProduct, ksp, meanSizeMm, freeWater, hydrateKg, saturationTemperatureC, KG_PER_MOL_WATER,
} from '../../../../../shared/prep/crystalliser.js';
import { stepDishOnBath, relax, readThermometer, COOLING_TAU, COOLING_TARGET, ROOM_C, DISH } from '../../../../../shared/prep/thermal.js';
import { cakeMoisture, trappedFraction, washDisplacement } from '../../../../../shared/prep/isolation.js';
import { absorbancePerCm, colourThrough } from '../../../../../shared/chem/spectra.js';
import { BANDS as ION_BANDS } from '../../../../../shared/qualitative/ions.js';
import { mulberry32 } from '../../../../../shared/numerics.js';

export const R_GAS = 8.314462618;
/** What colours the liquor: the near-infrared d–d band of Fe(H₂O)₆²⁺ with a red-orange tail (a strong solution is a pale blue-green), and iron(III) sulphate complexes, which are yellow-brown. */
export const BANDS = { Fe2: [{ l0: 960, eps: 2.0, sigma: 150 }, { l0: 420, eps: 0.22, sigma: 60 }], Fe3: ION_BANDS.FeSO4 };
/** g/mol. */
export const MM = { fe7: 278.01, as: 132.14, mohr: 392.14, mohrAnh: 284.05, feso4: 151.91, h2so4: 98.08, fe3ppt: 152.9, fe3sol: 200 };
export const WATER_KG_MOHR = hydrateKg({ hydrate: 6 });

/* ── The salt ─────────────────────────────────────────────────────────────── */

/**
 * Solubility of the hexahydrate, g per 100 g of water, anchored at 26.9 (20 °C) and carried by van 't Hoff with ΔH(solution) = 16 kJ/mol, which makes the
 * 80 °C figure about three times the 20 °C one, as it is for the ammonium iron sulphates. These are not measured points between the anchor and the ends.
 */
export const SOL = { anchorC: 20, anchorG: 26.9, dH: 16000 };
export const sHex = (tC) => SOL.anchorG * Math.exp((SOL.dH / R_GAS) * (1 / (SOL.anchorC + 273.15) - 1 / (tC + 273.15)));
/** Molality of the saturated solution: n mol of hexahydrate in 100 g of water also frees 6n mol of water. */
export const mSat = (tC) => { const n = sHex(tC) / MM.mohr; return n / (0.1 + WATER_KG_MOHR * n); };

export const MOHR = {
  id: 'mohr', label: 'Ferrous ammonium sulphate', formula: 'FeSO₄·(NH₄)₂SO₄·6H₂O',
  ions: [{ id: 'Fe', nu: 1 }, { id: 'NH4', nu: 2 }, { id: 'SO4', nu: 2 }],
  hydrate: 6, M: MM.mohr, Manh: MM.mohrAnh, density: 1.86, mSat,
};

/* ── Oxidation of iron(II) ────────────────────────────────────────────────── */
export const OX = { k88: 1.0e-4, Ea: 80e3, floor: 1e-4, ppt50: 0.003 };
export const kOx = (tC, hM) => OX.k88 * Math.exp((-OX.Ea / R_GAS) * (1 / (tC + 273.15) - 1 / 361.15)) * (OX.floor / (OX.floor + hM)) ** 2;
/** Fraction of the iron(III) that is a precipitate (a basic sulphate) at this acidity. */
export const pptFraction = (hM) => 1 / (1 + (hM / OX.ppt50) ** 2);

export const DROP_ML = 0.05;
export const ACID_M = 1;                                 // dilute H₂SO₄, mol/L
export const H_PER_ACID = 1.8;                           // H⁺ per H₂SO₄ in the first approximation (the second step is only part dissociated)
export const CAKE_LIQUOR_DENSITY = 1.1;
export const LOSS_ON_PAPER = 0.04;                       // of the liquor, left in the folds of a filter paper

/* ── The dish ─────────────────────────────────────────────────────────────── */

/**
 * The dish after "dissolve": what has been put in, at the room's temperature, on its way to the bath. The salts are whatever has not dissolved yet
 * at 25 °C (the equilibrium amount, as coarse solid) and the rest is liquor.
 */
export function newDish({ feG, asG, waterMl, acidDrops, roomC = ROOM_C }) {
  const nFe0 = feG / MM.fe7; const nAS = asG / MM.as; const nAcid = (acidDrops * DROP_ML * ACID_M) / 1000;
  const W0 = (waterMl * 0.997) / 1000 + 7 * nFe0 * KG_PER_MOL_WATER + (acidDrops * DROP_ML * 1.03) / 1000;
  const tot = { Fe: nFe0, NH4: 2 * nAS, SO4: nFe0 + nAS + nAcid };
  const nC0 = equilibriumCrystals(MOHR, tot, W0, roomC);
  return {
    ...newCrystals(tot, W0, nC0, nC0 > 0 ? 20 : 0, nC0 > 0),
    nFe0, nAS, nAcid, ox: 0, fe3Removed: 0, evapKg: 0, paperLossKg: 0,
    tC: roomC, bulbC: roomC, elapsed: 0, hotS: 0, bathS: 0, tMax: roomC, minWaterKg: W0,
    dehHot: 0, oxHot: 0, crystalsHotS: 0,
  };
}

/** Everything about the dish, derived from its state in one place. */
export function composition(c) {
  const nC = c.nC;
  const W = freeWater(MOHR, c.W0, nC);
  const nFeD = Math.max(0, c.tot.Fe - nC); const nNH4D = Math.max(0, c.tot.NH4 - 2 * nC); const nSO4D = Math.max(0, c.tot.SO4 - 2 * nC);
  const f = Math.min(nFeD, nNH4D / 2, nSO4D / 2);                 // formula units of Mohr's salt in solution
  const nASex = Math.max(0, nNH4D / 2 - nFeD); const nFeEx = Math.max(0, nFeD - nNH4D / 2);
  const hM = hydrogen(c, W);
  const pf = pptFraction(hM);
  const oxLive = Math.max(0, c.ox - c.fe3Removed);
  const fe3Ppt = oxLive * pf; const fe3Sol = oxLive * (1 - pf);
  const acidFree = Math.max(0, c.nAcid - oxLive);                 // sulphuric acid still unspent
  const liquorG = W * 1000 + f * MM.mohrAnh + nASex * MM.as + nFeEx * MM.feso4 + fe3Sol * MM.fe3sol + acidFree * MM.h2so4;
  const particles = 5 * f + 3 * nASex + 2 * nFeEx + 2.5 * fe3Sol + 3 * acidFree;
  return { W, nFeD, f, nASex, nFeEx, hM, fe3Ppt, fe3Sol, acidFree, liquorG, particles, crystalG: nC * MM.mohr };
}

/** [H⁺] from the acid that was added and has not been used up oxidising iron; water that has gone concentrates it. */
function hydrogen(c, W) {
  const nFeD = Math.max(0, c.tot.Fe - c.nC);
  const liters = W + 0.07 * nFeD;
  return Math.max(0, (H_PER_ACID * c.nAcid - 1.0 * Math.max(0, c.ox - c.fe3Removed)) / Math.max(liters, 1e-4));
}

/** One step of the dish. env: { bathC (the bath the dish stands on), onBath, cooling ('bench' | 'slow' | 'ice'), roomC }. The bath itself belongs to the bench: it warms whether or not a dish is on it. */
function stepOnce(c, env, h) {
  const room = env.roomC ?? ROOM_C;
  const comp = composition(c);
  const bathC = env.bathC ?? 100;
  let tC = c.tC; let W0 = c.W0; let evapKg = c.evapKg;
  if (env.onBath) {
    const r = stepDishOnBath({ tC, waterKg: comp.W, particlesMol: comp.particles, liquorG: comp.liquorG + comp.crystalG, crystalG: comp.crystalG }, bathC, h, room);
    tC = r.tC; W0 -= r.evapKg; evapKg += r.evapKg;
  } else {
    tC = relax(tC, COOLING_TARGET(env.cooling, room), COOLING_TAU[env.cooling], h);
  }
  /* Iron(II) in solution meets the air. */
  let { tot, ox } = c;
  const live = Math.max(0, tot.Fe - c.nC);
  const dOx = Math.min(live, kOx(tC, comp.hM) * live * h);
  if (dOx > 0) { tot = { ...tot, Fe: tot.Fe - dOx, SO4: tot.SO4 - dOx }; ox += dOx; }
  const cr = stepCrystals({ tot, W0, nC: c.nC, nuclei: c.nuclei, seeded: c.seeded }, MOHR, tC, h);
  /* Crystals left in a hot dish that has run short of water lose their water of crystallisation and are oxidised at the surface. */
  let { dehHot, oxHot, crystalsHotS } = c;
  if (cr.nC > 1e-6 && tC > 55 && comp.W < 0.003) {
    crystalsHotS += h;
    const arr = Math.exp((-DRY.EaDeh / R_GAS) * (1 / (tC + 273.15) - 1 / (OVEN_C + 273.15)));
    dehHot = 1 - (1 - dehHot) * Math.exp(-DRY.kDeh100 * arr * h);
    oxHot = 1 - (1 - oxHot) * Math.exp(-DRY.kOx100 * arr * h);
  }
  return {
    ...c, tot, W0, ox, evapKg, tC, nC: cr.nC, nuclei: cr.nuclei, seeded: cr.seeded, dehHot, oxHot, crystalsHotS,
    bulbC: readThermometer(c.bulbC, tC, h), elapsed: c.elapsed + h, hotS: c.hotS + (tC > 60 ? h : 0), bathS: c.bathS + (env.onBath ? h : 0), tMax: Math.max(c.tMax, tC),
    minWaterKg: Math.min(c.minWaterKg, freeWater(MOHR, W0, cr.nC)),
  };
}

/** Largest step the dish can take without the exponential in the nucleation rate inheriting it: a second on the bath, a few seconds off it. */
const stepFor = (env) => (env.onBath ? 1 : Math.min(15, Math.max(2, COOLING_TAU[env.cooling] / 120)));

/** `dt` seconds on the bench. */
export function advance(c, env, dt) {
  let s = c; let left = dt;
  const hMax = stepFor(env);
  while (left > 1e-9) { const h = Math.min(hMax, left); left -= h; s = stepOnce(s, env, h); }
  return s;
}

/** Scratch the dish with the glass rod: tiny glass splinters, a ready surface for the first crystal. */
export const scratch = (c) => (c.nC > 0 ? c : { ...c, seeded: true, nuclei: Math.max(c.nuclei, 1) });

/**
 * A glass rod dipped in the liquor and lifted out: the drop on it (about 0.05 mL, 0.04 g of water) cools to the room in a few seconds and, if it is
 * supersaturated enough, crystals show on it. This is the same nucleation as the dish's, integrated on a film a thousand times smaller, which is why
 * a solution that will crystallise in an hour in the dish can look clear on the rod: the film has far fewer chances to make a first nucleus.
 * Returns the seconds until the first crystal on the rod (null: none within a minute), the supersaturation the film reaches at room temperature,
 * and what it looks like.
 */
export const ROD = { filmKg: 4.0e-5, tau: 6, watchS: 60, quickS: 15 };
export function rodTest(c, roomC = ROOM_C) {
  const liquidW = freeWater(MOHR, c.W0, c.nC);
  const k = Math.min(1, ROD.filmKg / Math.max(liquidW, 1e-6));
  const live = { Fe: Math.max(0, c.tot.Fe - c.nC), NH4: Math.max(0, c.tot.NH4 - 2 * c.nC), SO4: Math.max(0, c.tot.SO4 - 2 * c.nC) };
  let film = newCrystals({ Fe: live.Fe * k, NH4: live.NH4 * k, SO4: live.SO4 * k }, liquidW * k);
  const sRoom = supersaturation(MOHR, film.tot, film.W0, 0, roomC);
  let t = 0; let tC = c.tC; let tFirst = null;
  while (t < ROD.watchS && tFirst === null) {
    tC = relax(tC, roomC, ROD.tau, 1);
    film = stepCrystals(film, MOHR, tC, 1); t += 1;
    if (film.nuclei >= 1) tFirst = t;
  }
  const look = tFirst === null ? 'none' : tFirst <= ROD.quickS ? 'crystals' : 'faint';
  return { tFirst, S: sRoom, look, positive: look === 'crystals', satC: saturationTemperatureC(MOHR, live, liquidW) };
}

/** Filter the hot liquor through a fluted paper: the iron(III) precipitate stays on it, some liquor is lost in the folds, crystals (there should be none) too. */
export function hotFilter(c) {
  const comp = composition(c);
  const keep = 1 - LOSS_ON_PAPER;
  const removed = comp.fe3Ppt;
  const lost = freeWater(MOHR, c.W0, c.nC) * LOSS_ON_PAPER;
  return {
    ...c, fe3Removed: c.fe3Removed + removed, paperLossKg: c.paperLossKg + lost,
    tot: { Fe: c.nC + (c.tot.Fe - c.nC) * keep, NH4: 2 * c.nC + (c.tot.NH4 - 2 * c.nC) * keep, SO4: 2 * c.nC + (c.tot.SO4 - 2 * c.nC) * keep },
    W0: c.W0 - lost,
  };
}

/** Pour `ml` of water into the dish: it mixes in and the liquor cools towards the water's temperature. */
export function addWater(c, ml, roomC = ROOM_C) {
  const comp = composition(c);
  const m = ml * 0.997;
  const heat = DISH.massG * DISH.cp + comp.liquorG * 3.6 + comp.crystalG * 1.1;
  const tC = (heat * c.tC + m * 4.18 * roomC) / (heat + m * 4.18);
  return { ...c, W0: c.W0 + m / 1000, tC, bulbC: Math.min(c.bulbC, tC + 2) };
}

/** What the dish looks like: for the picture and for the notebook's words. */
export function view(c) {
  const comp = composition(c);
  const sizeMm = meanSizeMm(MOHR, c.nC, c.nuclei);
  const lit = absorbancePerCm([{ bands: BANDS.Fe3, conc: comp.fe3Sol / Math.max(comp.W, 1e-4) * 0.9 }, { bands: BANDS.Fe2, conc: comp.nFeD / Math.max(comp.W, 1e-4) }]);
  const colour = colourThrough(lit, 1.6);
  const turbid = 1 - Math.exp(-comp.fe3Ppt * 1000 / 14);
  return {
    liquidMl: (comp.W * 1000 + comp.f * 120) / 1.0,
    crystalG: comp.crystalG, sizeMm, nuclei: c.nuclei, turbid, colour, fe3SolM: comp.fe3Sol / Math.max(comp.W, 1e-4),
    filmVisible: c.nC * MM.mohr > 0.05 && c.tC > 45,
  };
}

/* ── Isolation: filter, wash, dry ─────────────────────────────────────────── */

/**
 * The crystals on the paper after suction, with the liquor they hold. `seed` shuffles nothing here: the cake is a pure function of the dish.
 * The solutes are in the liquor at the concentration the dish had when it was filtered.
 */
export function filterCake(c) {
  const comp = composition(c);
  const sizeMm = meanSizeMm(MOHR, c.nC, c.nuclei);
  const crystalG = c.nC * MM.mohr;
  const moisture = crystalG > 0 ? cakeMoisture(sizeMm) : 0;
  const liquorG = Math.min(comp.liquorG, moisture * crystalG);
  const share = comp.liquorG > 0 ? liquorG / comp.liquorG : 0;
  const motherG = comp.liquorG - liquorG;
  return {
    crystalG, sizeMm, oxFrac: c.oxHot, dehFrac: c.dehHot, pptG: comp.fe3Ppt * MM.fe3ppt,
    liq: { waterG: comp.W * 1000 * share, ethG: 0, mohrF: comp.f * share, asEx: comp.nASex * share, feEx: comp.nFeEx * share, fe3: comp.fe3Sol * share, acid: comp.acidFree * share },
    mother: { liquorG: motherG, mohrF: comp.f * (1 - share), fe3Sol: comp.fe3Sol * (1 - share), asEx: comp.nASex * (1 - share), waterG: comp.W * 1000 * (1 - share) },
    washLossG: 0, pressedG: 0, ovenMin: 0, tooHot: c.tC > 55,
  };
}

const solventLiquidG = (cake) => cake.liq.waterG + cake.liq.ethG;

/** A wash of `mL` of `kind` ('ethanol' | 'icewater' | 'water'). */
export function washCake(cake, kind, mL) {
  if (kind === 'none' || mL <= 0 || cake.crystalG <= 0) return cake;
  const liquorMl = (cake.liq.waterG + cake.liq.ethG) / CAKE_LIQUOR_DENSITY;
  const trapped = trappedFraction(Math.max(cake.sizeMm, 0.02));
  const e = washDisplacement(mL, liquorMl) * (1 - trapped);
  const keep = 1 - e;
  const solventRemnantG = cakeMoisture(Math.max(cake.sizeMm, 0.02)) * cake.crystalG * (1 - trapped);
  /* What the wash dissolves of the crystals: water at its temperature, to 60 % of saturation as it runs through; ethanol almost nothing. */
  const loss = kind === 'ethanol' ? 0.002 * mL : Math.min(cake.crystalG * 0.5, 0.6 * (sHex(kind === 'icewater' ? 2 : 22) / 100) * mL * 0.997);
  const liq = {
    waterG: cake.liq.waterG * keep + (kind === 'ethanol' ? 0 : solventRemnantG),
    ethG: cake.liq.ethG * keep + (kind === 'ethanol' ? solventRemnantG : 0),
    mohrF: cake.liq.mohrF * keep, asEx: cake.liq.asEx * keep, feEx: cake.liq.feEx * keep, fe3: cake.liq.fe3 * keep, acid: cake.liq.acid * keep,
  };
  const crystalG = Math.max(0, cake.crystalG - loss);
  return { ...cake, liq, crystalG, sizeMm: cake.sizeMm * Math.cbrt(crystalG / cake.crystalG), washLossG: cake.washLossG + loss };
}

export const OVEN_C = 100;
export const DRY = { tauEthanol: 120, tauWater: 1500, ovenWater: 150, press: 0.8, kDeh100: 3.0e-4, EaDeh: 100e3, kOx100: 1.5e-4 };

/** Dry the cake: 'press' between folds of filter paper (once), 'air' for `minutes`, or 'oven' at 100 °C for `minutes`. */
export function dryCake(cake, mode, minutes = 0) {
  let c = cake;
  if (mode === 'press') {
    const keep = 1 - DRY.press;
    return { ...c, liq: { waterG: c.liq.waterG * keep, ethG: c.liq.ethG * keep, mohrF: c.liq.mohrF * keep, asEx: c.liq.asEx * keep, feEx: c.liq.feEx * keep, fe3: c.liq.fe3 * keep, acid: c.liq.acid * keep }, pressedG: c.pressedG + solventLiquidG(c) * DRY.press };
  }
  const s = minutes * 60;
  if (mode === 'air') {
    return { ...c, liq: { ...c.liq, ethG: c.liq.ethG * Math.exp(-s / DRY.tauEthanol), waterG: c.liq.waterG * Math.exp(-s / DRY.tauWater) } };
  }
  if (mode === 'oven') {
    const dehydrated = 1 - Math.exp(-s * DRY.kDeh100);
    const oxidised = 1 - Math.exp(-s * DRY.kOx100);
    return {
      ...c, liq: { ...c.liq, ethG: 0, waterG: c.liq.waterG * Math.exp(-s / DRY.ovenWater) },
      dehFrac: 1 - (1 - c.dehFrac) * (1 - dehydrated), oxFrac: 1 - (1 - c.oxFrac) * (1 - oxidised), ovenMin: c.ovenMin + minutes,
    };
  }
  return c;
}

/** What is on the paper, as masses: the crystal (less the water an oven has driven off), the solid that the drying liquor leaves, and what is still wet. */
export function contents(cake) {
  const crystal = cake.crystalG * (1 - cake.dehFrac * (WATER_KG_MOHR * 1000) / MM.mohr);
  const residue = {
    mohr: cake.liq.mohrF * MM.mohr, as: cake.liq.asEx * MM.as, fe: cake.liq.feEx * MM.fe7, fe3: cake.liq.fe3 * MM.fe3sol, acid: cake.liq.acid * MM.h2so4, ppt: cake.pptG,
  };
  const wet = cake.liq.waterG + cake.liq.ethG;
  const solids = crystal + residue.mohr + residue.as + residue.fe + residue.fe3 + residue.acid + residue.ppt;
  const mohrTrue = crystal + residue.mohr;
  return { crystal, residue, wet, solids, total: solids + wet, mohrTrue, purity: solids > 0 ? mohrTrue / solids : 0 };
}

/** The colour of the crystals as they lie on the paper. */
export function crystalHex(cake) {
  const ct = contents(cake);
  const yellow = Math.min(1, (ct.residue.fe3 + ct.residue.ppt) / Math.max(ct.solids, 1e-6) * 14 + cake.oxFrac * 1.6);
  const white = Math.min(1, cake.dehFrac * 1.4);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  let rgb = [0.66, 0.84, 0.76];                                   // pale blue-green
  rgb = mix(rgb, [0.80, 0.62, 0.24], yellow);
  rgb = mix(rgb, [0.90, 0.92, 0.88], white);
  return `#${rgb.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;
}

/** Free-hand words for what the crystals look like. */
export function crystalWords(cake) {
  const ct = contents(cake);
  const size = cake.sizeMm;
  const habit = size >= 2.5 ? 'large, well-formed pale blue-green crystals' : size >= 1 ? 'small pale blue-green crystals' : size >= 0.3 ? 'a fine pale green powder of tiny crystals' : 'a very fine, paste-like pale green powder';
  const tint = (ct.residue.fe3 + ct.residue.ppt) / Math.max(ct.solids, 1e-6) > 0.01 || cake.oxFrac > 0.08 ? ' with a yellow-brown tinge' : '';
  const white = cake.dehFrac > 0.15 ? ', gone dull and powdery on the surface' : '';
  const wet = ct.wet / Math.max(ct.total, 1e-6) > 0.03 ? ', still wet' : '';
  return `${habit}${tint}${white}${wet}`;
}

/** The theoretical mass of Mohr's salt for the amounts of reagent in the dish at the start. */
export const theoreticalG = (nFe0, nAS) => Math.min(nFe0, nAS) * MM.mohr;

/* ── The student's weighings ──────────────────────────────────────────────── */

/** True masses of the reagents the student believes they have weighed out: balance readout to 0.01 g (a seeded error of at most one count). */
export const reading = (trueG, seed, k = 0) => {
  const u = mulberry32((seed * 7919 + k * 104729 + Math.round(trueG * 1000)) >>> 0)();
  return Math.round((trueG + (u - 0.5) * 0.012) * 100) / 100;
};
