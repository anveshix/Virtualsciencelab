/**
 * XII-CHE-F02 — potassium ferric oxalate, K₃[Fe(C₂O₄)₃]·3H₂O, from Mohr's salt. Pure: no React, no three, no store (the store is useFerri.js).
 *
 *   (NH₄)₂Fe(SO₄)₂·6H₂O + H₂C₂O₄ → FeC₂O₄·2H₂O↓ + (NH₄)₂SO₄ + H₂SO₄ + 4H₂O                         boil, settle, decant, wash
 *   6 FeC₂O₄ + 3 H₂O₂ + 6 K₂C₂O₄ → 4 K₃[Fe(C₂O₄)₃] + 2 Fe(OH)₃                                       40 °C, drop by drop
 *   2 Fe(OH)₃ + 3 H₂C₂O₄ + 3 K₂C₂O₄ → 2 K₃[Fe(C₂O₄)₃] + 6 H₂O                                        boiling, until clear green
 *
 * None of that is written down as a rule. The beaker holds millimoles of K⁺, NH₄⁺, SO₄²⁻, oxalate, iron(II) and iron(III) and a volume; ferrisol.js solves the
 * acid–base and complex equilibria of them (so the brown Fe(OH)₃ is whatever the oxalate and the acidity leave undissolved, and the third of the iron that the first
 * equation puts there comes out of the stoichiometry instead of being typed in); this file adds the TIME the chemistry takes — the oxidation of the solid ferrous oxalate
 * by hydrogen peroxide and the peroxide's own decomposition (which the iron(III) it makes catalyses, so that hot or fast addition wastes it and froths over), how long a gel
 * takes to dissolve in oxalic acid, how a precipitate that has not been boiled stays suspended and goes down the sink — and the heat of a hot plate under a beaker.
 * The final liquor goes to the crystalliser kit as a salt of K⁺ and [Fe(C₂O₄)₃]³⁻ in water and ethanol. The complex is photoreduced (Φ ≈ 1.2 per photon absorbed)
 * to yellow iron(II) oxalate and carbon dioxide: the reason the crystals are kept in the dark.
 */
import {
  newCrystals, stepCrystals, supersaturation, equilibriumCrystals, meanSizeMm, freeWater, hydrateKg, saturationTemperatureC, KG_PER_MOL_WATER,
} from '../../../../../shared/prep/crystalliser.js';
import { stepDishOnBath, relax, readThermometer, pSat, COOLING_TAU, COOLING_TARGET, ROOM_C, DISH, L_VAP } from '../../../../../shared/prep/thermal.js';
import { cakeMoisture, trappedFraction, washDisplacement } from '../../../../../shared/prep/isolation.js';
import { solve, liquidColour, M_SOLID } from './ferrisol.js';
import { mulberry32 } from '../../../../../shared/numerics.js';

export const R_GAS = 8.314462618;
/** g/mol. */
export const MM = { mohr: 392.14, oxA: 126.07, kox: 184.23, prod: 491.24, prodAnh: 437.2, fec2o4: M_SOLID.FeC2O4, feoh3: M_SOLID.FeOH3, k2so4: 174.26, k2ox: 184.23, h2ox: 90.03 };
/** The reagents on the shelf, besides what is weighed. */
export const SHELF = { oxAMl: 25, koxMl: 15, satOxM: 0.75, h2o2M: 1.76, dropMl: 0.05, acidM: 1, hotWaterC: 85, heelMl: 3, paperLoss: 0.04, beakerWallMl: 1.5 };

/* ── The salt ─────────────────────────────────────────────────────────────── */

/**
 * Solubility of the trihydrate, g per 100 g of water: 4.7 at 0 °C and 11.7 at 20 °C (the handbook figures; van 't Hoff between them, ΔH ≈ 30 kJ/mol) and, above 20 °C,
 * 25 kJ/mol, which makes it about 40 g at 60 °C and 100 g at 100 °C ("very soluble in hot water"). Ethanol lowers it, as it lowers every ionic salt's:
 * a factor exp(−6φ) for a volume fraction φ of ethanol (0.05 at φ = 0.5).
 */
export const SOL = { c0: 4.7, c20: 11.7, dHhot: 25000, kEth: 6 };
const dHcold = (R_GAS * Math.log(SOL.c20 / SOL.c0)) / (1 / 273.15 - 1 / 293.15);
export const sHyd = (tC) => SOL.c20 * Math.exp(((tC <= 20 ? dHcold : SOL.dHhot) / R_GAS) * (1 / 293.15 - 1 / (tC + 273.15)));
export const ethFactor = (phi) => Math.exp(-SOL.kEth * phi);
const molalOf = (s) => { const n = s / MM.prod; return n / (0.1 + hydrateKg({ hydrate: 3 }) * n); };

/** The crystalliser kit's description of the salt, in a liquor whose ethanol fraction is φ. */
export const K3 = (phi = 0) => ({
  id: 'k3', label: 'Potassium ferric oxalate', formula: 'K₃[Fe(C₂O₄)₃]·3H₂O',
  ions: [{ id: 'K', nu: 3 }, { id: 'FeOx', nu: 1 }], hydrate: 3, M: MM.prod, Manh: MM.prodAnh, density: 2.13, mSat: (tC) => molalOf(sHyd(tC)) * ethFactor(phi),
});

/** Potassium sulphate: the white salt that rides down with the product if the sulphate was not washed out of the ferrous oxalate. */
export const SOL_K2SO4 = { c20: 11.1, dH: 8800, kEth: 9.2 };
export const mK2SO4 = (tC, phi) => { const s = SOL_K2SO4.c20 * Math.exp((SOL_K2SO4.dH / R_GAS) * (1 / 293.15 - 1 / (tC + 273.15))) * Math.exp(-SOL_K2SO4.kEth * phi); return (10 * s) / MM.k2so4; };
/** Potassium oxalate monohydrate (36.4 g per 100 g of water at 20 °C): molality of its saturated solution, K_sp = 4m³. */
export const mK2OX = (tC, phi) => ((10 * 36.4) / MM.kox) * Math.exp((6000 / R_GAS) * (1 / 293.15 - 1 / (tC + 273.15))) * Math.exp(-6 * phi);

/* ── Light ────────────────────────────────────────────────────────────────── */
/** Photons in the 350–480 nm band, µmol m⁻² s⁻¹, at the dish (dark: wrapped in foil, or in a cupboard); Φ for Fe²⁺ from [Fe(C₂O₄)₃]³⁻ is 1.2 (Hatchard & Parker). */
export const LIGHT = { dark: 0, room: 0.6, window: 15, sun: 150 };
export const PHI = 1.2;
export const DISH_AREA_M2 = 0.005;
export const PAPER_AREA_M2 = 0.0015;
export const CRUST_MAX = 0.14;

/* ── Time: kinetics of the beaker ─────────────────────────────────────────── */
const arr = (Ea, tC, ref) => Math.exp((Ea / R_GAS) * (1 / (ref + 273.15) - 1 / (tC + 273.15)));
/**
 * ox:  solid iron(II) oxalate → iron(III) by peroxide, per second at 40 °C with peroxide to spare (half-life 100 s), Ea 55 kJ/mol, saturating in [H₂O₂] (K_m 12 mM).
 * dec: peroxide decomposition, per second at 40 °C: 1/900 with the iron(III) that catalyses it all there (about 12 mmol), a tenth of it without; Ea 70 kJ/mol.
 * gel: Fe(OH)₃ dissolving in oxalic acid, time constant 110 s at 40 °C, Ea 40 kJ/mol (11 s boiling). Precipitation is quick (2 s).
 */
export const KIN = { ox: { k40: 1 / 144, Ea: 55e3, Km: 0.012 }, dec: { k40: 1 / 900, Ea: 70e3, bg: 0.1, cat: 3, boost: 6 }, gel: { tau40: 110, Ea: 40e3, tauPpt: 2 }, foam: { mlPerMmol: 24.5, hold: 2.5, tau: 10, liq: 1.0 } };
export const BEAKER = { glassJ: 44, U: 0.15, areaCm2: 28, volMl: 100, dryMl: 2 };

/**
 * A fresh beaker: Mohr's salt in water and a little acid, the other two reagents made up in their own small beakers. `moG`, `oxG`, `koxG` are the TRUE masses.
 * Everything in mmol; a drop of 1 M H₂SO₄ is 0.05 mmol of sulphate with no cation, which is how the charge balance learns that it is an acid.
 */
export function newBeaker({ moG, oxG, koxG, waterMl, drops, roomC = ROOM_C }) {
  const nFe = (moG / MM.mohr) * 1000; const nDrop = drops * SHELF.dropMl * SHELF.acidM;
  return {
    V: waterMl + drops * SHELF.dropMl, tC: roomC, bulbC: roomC,
    mmol: { K: 0, NH4: 2 * nFe, SO4: 2 * nFe + nDrop, ox: 0, Fe2: nFe, Fe3: 0 }, fe3s: 0, h2o2: 0,
    bottles: { oxA: { mmol: (oxG / MM.oxA) * 1000, mL: SHELF.oxAMl, used: false }, kox: { mmol: (koxG / MM.kox) * 1000, mL: SHELF.koxMl, used: false } },
    n0: { Fe: nFe, oxA: (oxG / MM.oxA) * 1000, kox: (koxG / MM.kox) * 1000, drops },
    elapsed: 0, settleS: 1e5, digestS: 0, boilS: 0, foam: 0, foamMax: 0, o2mmol: 0, h2o2Added: 0, h2o2Wasted: 0, wastedWarm: 0, addMaxC: roomC, oxBurnt: 0, dry: false, plateC: roomC, hotS: 0, tMax: roomC,
    lost: { decant: 0, fines: 0, froth: 0, paper: 0, left: 0, baked: 0 }, lostMl: 0, washes: 0, decants: 0, boiledAfterOxA: 0,
    added: { oxA: false, kox: false, water: 0, hotWater: 0, satOx: 0, h2o2: 0 }, oxidisedMmol: 0,
  };
}

const memo = new WeakMap();
/** The speciation of the beaker as it stands, with the gel held at the amount it really is (memoised on the object). */
export function speciation(b) {
  const hit = memo.get(b);
  if (hit) return hit;
  const sp = solve({ V: b.V, mmol: b.mmol, fe3s: b.fe3s }, b.tC);
  memo.set(b, sp);
  return sp;
}
/** Where the system would come to if it were left: the gel free to dissolve. */
const memoEq = new WeakMap();
export function equilibrium(b) {
  const hit = memoEq.get(b);
  if (hit) return hit;
  const sp = solve({ V: b.V, mmol: b.mmol }, b.tC);
  memoEq.set(b, sp);
  return sp;
}

/** Fraction of each solid that has settled out of suspension. A precipitate boiled for a few minutes is coarse; one that has not been is mostly fines. */
export const finesOf = (b) => 0.03 + 0.32 * Math.exp(-b.digestS / 60);
export const settledFe2 = (b) => { const f = finesOf(b); return (1 - f) * (1 - Math.exp(-b.settleS / 45)) + f * (1 - Math.exp(-b.settleS / 2400)); };
export const settledFe3 = (b) => 1 - Math.exp(-b.settleS / 180);

const mixIn = (b, mL, tAdd, mmol = {}, h2o2 = 0) => {
  const C = b.V * 3.9 + BEAKER.glassJ; const add = mL * 4.0;
  const mm = { ...b.mmol }; for (const [k, v] of Object.entries(mmol)) mm[k] = (mm[k] ?? 0) + v;
  return { ...b, V: b.V + mL, tC: (C * b.tC + add * tAdd) / (C + add), mmol: mm, h2o2: b.h2o2 + h2o2, settleS: 0 };
};

/** Pour in one of the two solutions that were made up at the start. */
export function pourBottle(b, which, roomC = ROOM_C) {
  const bot = b.bottles[which];
  if (!bot || bot.used) return b;
  const out = mixIn(b, bot.mL, roomC, which === 'oxA' ? { ox: bot.mmol } : { K: 2 * bot.mmol, ox: bot.mmol });
  return { ...out, bottles: { ...b.bottles, [which]: { ...bot, used: true } }, added: { ...b.added, [which]: true }, boiledAfterOxA: which === 'oxA' ? 0 : b.boiledAfterOxA };
}
export const addH2O2 = (b, mL, roomC = ROOM_C) => ({ ...mixIn(b, mL, roomC, {}, mL * SHELF.h2o2M), h2o2Added: b.h2o2Added + mL * SHELF.h2o2M, addMaxC: Math.max(b.addMaxC, b.tC), added: { ...b.added, h2o2: b.added.h2o2 + mL } });
export const addSatOx = (b, mL, roomC = ROOM_C) => ({ ...mixIn(b, mL, roomC, { ox: mL * SHELF.satOxM }), added: { ...b.added, satOx: b.added.satOx + mL } });
export const addWater = (b, mL, hot = true, roomC = ROOM_C) => ({ ...mixIn(b, mL, hot ? SHELF.hotWaterC : roomC), added: { ...b.added, [hot ? 'hotWater' : 'water']: b.added[hot ? 'hotWater' : 'water'] + mL } });

/**
 * The hot plate: a thermostat holds the plate at `setC` (0 = off) by a proportional heater (40 W/K, 400 W at most) under an aluminium top (350 J/K, 0.5 W/K to the air).
 * A vessel standing on it takes heat through its base (`G`, W/K): the temperature of the load follows the plate's, late, and keeps climbing for a while after the dial is turned down.
 */
export const PLATE = { C: 350, U: 0.5, Kp: 40, P: 400, G: 5 };
export function stepPlate(plateC, setC, loadC, h, room) {
  const p = setC > 0 ? Math.max(0, Math.min(PLATE.P, PLATE.Kp * (setC - plateC))) : 0;
  const q = PLATE.G * (plateC - loadC);
  return { plateC: plateC + ((p - PLATE.U * (plateC - room) - q) * h) / PLATE.C, q };
}

/** The water bath on the plate: 150 mL in a 250 mL beaker (727 J/K), a wide open surface, evaporating above 60 °C; the dish takes its heat from it. */
export const BATHB = { C: 727, U: 1.4, G: 8, evap: 0.35 };
export function stepBathPlate(bathC, plateC, setC, dt, room = ROOM_C) {
  let t = bathC; let p = plateC; let left = dt;
  while (left > 1e-9) {
    const h = Math.min(1, left); left -= h;
    const heat = setC > 0 ? Math.max(0, Math.min(PLATE.P, PLATE.Kp * (setC - p))) : 0;
    const q = BATHB.G * (p - t);
    p += ((heat - PLATE.U * (p - room) - q) * h) / PLATE.C;
    t = Math.min(100, t + ((q - BATHB.U * (t - room) - (t > 60 ? BATHB.evap * (t - 60) : 0)) * h) / BATHB.C);
  }
  return { bathC: t, plateC: p };
}

/** The reaction beaker on the plate: heat from the plate, loss to the air and by evaporation; at 100 °C the surplus power boils the liquid away. */
function stepHeat(b, plate, h, room) {
  const massG = b.V * 1.03; const C = massG * 3.9 + BEAKER.glassJ;
  const evap = b.tC < 99.7 ? Math.max(0, DISH.K * (BEAKER.areaCm2 / DISH.A0) * (0.98 * pSat(b.tC) - 0.5 * pSat(room))) / 1000 : 0;
  const pl = stepPlate(plate.plateC, plate.setC, b.tC, h, room);
  const q = pl.q - BEAKER.U * (b.tC - room) - L_VAP * evap;
  let tC = b.tC; let V = b.V - (evap * h * 1000) / 0.997;
  if (tC >= 99.9 && q > 0 && V >= BEAKER.dryMl) { V -= ((q / L_VAP) * h * 1000) / 0.997; tC = 100; } else tC = Math.min(V < BEAKER.dryMl ? 300 : 100, tC + (q * h) / C);
  return { tC: Math.max(room - 2, tC), V: Math.max(V, 0.3), plateC: pl.plateC };
}

/** One small step of the beaker: heat, peroxide, the gel, settling. */
function stepOnce(b, env, h, eq) {
  const room = env.roomC ?? ROOM_C;
  const heat = stepHeat(b, env, h, room);
  let { tC, V } = heat;
  let { h2o2, foam, fe3s, settleS, digestS, boilS, o2mmol, h2o2Wasted, wastedWarm, oxidisedMmol, oxBurnt, dry } = b;
  const mm = { ...b.mmol }; const lost = { ...b.lost }; let lostMl = b.lostMl;
  const hot = tC;
  /* Peroxide: it oxidises solid iron(II) oxalate (saturating in its own concentration), and it decomposes, faster hot and faster with iron(III) about to catalyse it. */
  if (h2o2 > 1e-9) {
    const c = h2o2 / Math.max(V, 1);
    const rOx = mm.Fe2 > 1e-9 ? (arr(KIN.ox.Ea, hot, 40) * KIN.ox.k40 * mm.Fe2 * c) / (c + KIN.ox.Km) : 0;
    const cat = KIN.dec.bg + KIN.dec.boost * Math.min(1, mm.Fe3 / KIN.dec.cat);
    const rDec = arr(KIN.dec.Ea, hot, 40) * KIN.dec.k40 * cat * h2o2;
    let dFe = Math.min(mm.Fe2, rOx * h); let dDec = rDec * h;
    const need = dFe / 2 + dDec;
    if (need > h2o2) { const k = h2o2 / need; dFe *= k; dDec *= k; }
    /* Hot peroxide also burns the ligand it sits in (iron-catalysed, a quarter of what decomposes at 80 °C and above). */
    const burn = Math.min(mm.ox, dDec * 0.25 * Math.max(0, Math.min(1, (hot - 50) / 30)));
    mm.ox -= burn; mm.Fe2 -= dFe; mm.Fe3 += dFe;
    h2o2 -= dFe / 2 + dDec; h2o2Wasted += dDec; if (hot <= 60) wastedWarm += dDec; oxidisedMmol += dFe; oxBurnt += burn;
    const o2 = (dDec - burn) / 2; o2mmol += o2;
    foam += o2 * KIN.foam.mlPerMmol * (hot + 273.15) / 298.15 * KIN.foam.hold;
  }
  foam *= Math.exp(-h / KIN.foam.tau);
  /* Froth over the rim: what rises above the lip takes liquor with it. */
  let Vnow = V; const headroom = Math.max(BEAKER.volMl - V, 4);
  if (foam > headroom) {
    const over = foam - headroom; const spill = Math.min(Vnow * 0.5, KIN.foam.liq * over); const f = Vnow > 0 ? spill / Vnow : 0;
    const fe = (mm.Fe2 + mm.Fe3) * f;
    for (const k of Object.keys(mm)) mm[k] *= 1 - f;
    h2o2 *= 1 - f; fe3s *= 1 - f; Vnow -= spill; lostMl += spill; lost.froth += fe; foam = headroom;
  }
  /* Boiled nearly dry: what is left bakes onto the glass. */
  if (Vnow < BEAKER.dryMl) {
    dry = true;
    const f = 1 - Math.exp(-h / 15); const fe = (mm.Fe2 + mm.Fe3) * f;
    mm.Fe2 *= 1 - f; mm.Fe3 *= 1 - f; mm.ox *= 1 - 0.7 * f; fe3s *= 1 - f; lost.baked += fe;
  }
  /* The gel: it forms when the liquid cannot hold the iron(III), and goes back only at a rate. */
  const eqGel = eq.solids.FeOH3;
  if (eqGel >= fe3s) fe3s += (eqGel - fe3s) * (1 - Math.exp(-h / KIN.gel.tauPpt));
  else fe3s += (eqGel - fe3s) * (1 - Math.exp(-h / (KIN.gel.tau40 / arr(KIN.gel.Ea, hot, 40))));
  fe3s = Math.min(fe3s, mm.Fe3);
  /* Settling: boiling and frothing keep everything in suspension. */
  const boiling = hot > 97 || foam > 0.1;
  settleS = boiling ? 0 : settleS + h;
  if (eq.solids.FeC2O4 > 0.3 && hot > 85) digestS += h;
  if (hot > 99) boilS += h;
  return {
    ...b, V: Vnow, tC, plateC: heat.plateC, mmol: mm, h2o2, fe3s, foam, settleS, digestS, boilS, o2mmol, h2o2Wasted, wastedWarm, oxidisedMmol, oxBurnt, dry, lost, lostMl, foamMax: Math.max(b.foamMax, foam / headroom),
    bulbC: readThermometer(b.bulbC, tC, h), elapsed: b.elapsed + h, hotS: b.hotS + (hot > 60 ? h : 0), tMax: Math.max(b.tMax, tC),
  };
}

/** `dt` seconds with the plate held at `env.setC` (0 = off; the plate's own temperature is `env.plateC`, carried in `b.plateC`). The speciation is solved once per few seconds, not per step. */
export function advanceBeaker(b, env, dt) {
  let s = b; let left = dt; let plateC = env.plateC ?? b.plateC;
  while (left > 1e-9) {
    const block = Math.min(left, s.h2o2 > 1e-6 ? 3 : s.fe3s > 1e-6 ? 6 : 10); left -= block;
    const eq = equilibrium(s);
    let t = block;
    while (t > 1e-9) { const h = Math.min(1, t); t -= h; s = stepOnce(s, { ...env, plateC }, h, eq); plateC = s.plateC; }
  }
  return s;
}

/* ── What the beaker looks like ───────────────────────────────────────────── */

/**
 * For the picture and the notebook's words. Everything here is what a student can SEE: the liquid's colour, the cloud in it, the bed on the bottom, the froth;
 * the pH is what a pH paper dipped in it would read (to half a unit, with the paper's own scatter, in `paper`).
 */
export function beakerView(b) {
  const sp = speciation(b);
  const colour = liquidColour(sp, 1.4);
  const yellowMg = sp.solids.FeC2O4 * MM.fec2o4; const brownMg = b.fe3s * MM.feoh3; const V = Math.max(b.V, 1);
  const susp = { y: yellowMg * (1 - settledFe2(b)), b: brownMg * (1 - settledFe3(b)) };
  const turbidMg = (susp.y + susp.b) / V;
  const scatterRgb = susp.y + susp.b > 0 ? [(susp.y * 0.89 + susp.b * 0.55) / (susp.y + susp.b), (susp.y * 0.78 + susp.b * 0.23) / (susp.y + susp.b), (susp.y * 0.35 + susp.b * 0.1) / (susp.y + susp.b)] : [0.5, 0.4, 0.1];
  const bedMg = { y: yellowMg - susp.y, b: brownMg - susp.b };
  const bedTotal = bedMg.y + bedMg.b;
  const bedRgb = bedTotal > 0 ? [(bedMg.y * 0.89 + bedMg.b * 0.55) / bedTotal, (bedMg.y * 0.78 + bedMg.b * 0.23) / bedTotal, (bedMg.y * 0.35 + bedMg.b * 0.1) / bedTotal] : [0.8, 0.7, 0.2];
  return {
    liquidMl: b.V, colour, pH: sp.pH, turbid: Math.min(1, turbidMg / 8), scatterRgb, bedG: bedTotal / 1000, bedRgb, yellowMmol: sp.solids.FeC2O4, brownMmol: b.fe3s,
    solidsMmol: sp.solids.FeC2O4 + b.fe3s, foam: Math.min(1.6, b.foam / Math.max(BEAKER.volMl - b.V, 4)), tC: b.tC, bulbC: b.bulbC, clearGreen: sp.solids.FeC2O4 + b.fe3s < 0.05 && sp.c.Feox3 * V > 0.4 * b.mmol.Fe3,
    green: (sp.c.Feox3 + sp.c.Feox2) * V, h2o2Mmol: b.h2o2,
  };
}

/** A pH paper dipped in the beaker: the true pH of the liquid, the paper's own colour scatter (σ 0.25), read to the half unit. */
export function phPaper(b, seed, k = 0) {
  const pH = speciation(b).pH;
  const u = mulberry32((seed * 2749 + k * 7919 + Math.round(pH * 100)) >>> 0);
  const g = (u() + u() + u() - 1.5) * 0.9;
  const read = Math.round((pH + 0.25 * g) * 2) / 2;
  return { pH: Math.max(0, Math.min(14, read)), true: pH };
}
/** Universal-indicator colour for a pH. */
export function paperHex(pH) {
  const stops = [[0, '#e8402a'], [2, '#ef6a2a'], [3, '#f39a2a'], [4, '#f4c52c'], [5, '#e4d92f'], [6, '#a8d238'], [7, '#4fb86a'], [8, '#2fa59a'], [9, '#2c7fb0'], [10, '#4a5ca8'], [12, '#6a3f95']];
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  for (let i = 1; i < stops.length; i += 1) if (pH <= stops[i][0]) { const t = (pH - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]); const a = rgb(stops[i - 1][1]); const c = rgb(stops[i][1]); return `#${a.map((v, j) => Math.round(v + (c[j] - v) * t).toString(16).padStart(2, '0')).join('')}`; }
  return stops[stops.length - 1][1];
}

/* ── Decanting, washing and filtering the beaker ──────────────────────────── */

/**
 * Pour off the liquid, leaving the precipitate and a heel. What is still in suspension goes with it, in proportion to the liquid that goes; so does whatever iron
 * was dissolved. Returns the beaker and the iron (mmol) that went down the sink.
 */
export function decant(b) {
  const sp = speciation(b);
  const solids = { y: sp.solids.FeC2O4, b: b.fe3s };
  const heel = Math.min(b.V, SHELF.heelMl); const f = Math.max(0, 1 - heel / b.V);
  const leave = { y: solids.y * (1 - settledFe2(b)) * f, b: solids.b * (1 - settledFe3(b)) * f };
  const dis = { ...b.mmol }; dis.Fe2 -= solids.y; dis.ox -= solids.y; dis.Fe3 -= solids.b;
  const keep = {}; for (const k of Object.keys(dis)) keep[k] = Math.max(0, dis[k]) * (1 - f);
  const ret = { y: solids.y - leave.y, b: solids.b - leave.b };
  keep.Fe2 += ret.y; keep.ox += ret.y; keep.Fe3 += ret.b;
  const feBefore = b.mmol.Fe2 + b.mmol.Fe3; const feAfter = keep.Fe2 + keep.Fe3;
  const gone = feBefore - feAfter; const fines = leave.y + leave.b;
  return { ...b, V: heel, mmol: keep, fe3s: ret.b, h2o2: b.h2o2 * (1 - f), lost: { ...b.lost, decant: b.lost.decant + (gone - fines), fines: b.lost.fines + fines }, decants: b.decants + 1, goneFe: gone, goneFines: fines };
}

/* ── The dish ─────────────────────────────────────────────────────────────── */

const VOL = { k3: 0.208, kox: 0.07, h2ox: 0.045, k2so4: 0.066 };
/**
 * Transfer the beaker to the evaporating dish, through a fluted filter paper (`filter: true`) or straight (the solids go along, and stay solids). The liquid is what the
 * speciation says is dissolved: of the iron(III), the part that is [Fe(C₂O₄)₃]³⁻ and could be crystallised as the potassium salt (at most a third of the oxalate,
 * a third of the potassium); everything else dissolved stays in the mother liquor.
 */
export function toDish(b, { filter }) {
  const sp = speciation(b);
  const solids = { y: sp.solids.FeC2O4, b: b.fe3s };
  const wall = Math.min(SHELF.beakerWallMl, b.V * 0.1);
  let V = b.V - wall;
  if (filter) V -= V * SHELF.paperLoss;
  const share = V / b.V;
  const dis = { ...b.mmol }; dis.Fe2 -= solids.y; dis.ox -= solids.y; dis.Fe3 -= solids.b;
  const take = (k) => Math.max(0, dis[k]) * share;
  const liq = { K: take('K'), NH4: take('NH4'), SO4: take('SO4'), ox: take('ox'), Fe2: take('Fe2'), Fe3: take('Fe3') };
  const junk = filter ? { y: 0, b: 0 } : { y: solids.y * share, b: solids.b * share };
  const frac3 = (sp.c.Feox3) / Math.max(1e-12, sp.c.Fe3 + sp.c.Feox + sp.c.Feox2 + sp.c.Feox3);
  const feox = Math.max(0, Math.min(liq.Fe3 * frac3, liq.K / 3, liq.ox / 3));
  const dissolvedVol = feox * VOL.k3 + Math.max(0, liq.K - 3 * feox) * 0.03 + Math.max(0, liq.ox - 3 * feox) * VOL.h2ox;
  const W0 = Math.max(0.002, ((V - dissolvedVol) * 0.997) / 1000);
  const tot = { K: liq.K / 1000, FeOx: feox / 1000 };
  const feDissolved = Math.max(0, dis.Fe2) + Math.max(0, dis.Fe3);
  const feSolids = solids.y + solids.b;
  return {
    ...newCrystals(tot, W0, 0, 0, false),
    rest: { NH4: liq.NH4, SO4: liq.SO4, ox: liq.ox - 3 * feox, Fe2: liq.Fe2, FeNot: liq.Fe3 - feox },
    junk, ethMl: 0, evapKg: 0, tC: b.tC, bulbC: b.bulbC, elapsed: 0, hotS: 0, bathS: 0, tMax: b.tC, minWaterKg: W0, crystalsHotS: 0, photoMmol: 0, dehHot: 0,
    feIn: liq.Fe2 + liq.Fe3 + junk.y + junk.b, feOther: liq.Fe2 + junk.y + junk.b, filtered: filter, fromBeaker: { pH: sp.pH, frac3 },
    lost: { ...b.lost, paper: b.lost.paper + (filter ? feSolids : 0), left: (b.lost.left ?? 0) + feDissolved * (1 - share) + (filter ? 0 : feSolids * (1 - share)) },
  };
}

const phiOf = (c) => { const waterMl = (freeWater(K3(0), c.W0, c.nC) * 1000) / 0.997; return c.ethMl > 0 ? c.ethMl / (c.ethMl + Math.max(waterMl, 0.1)) : 0; };
/** What the dish holds, derived in one place. */
export function composition(c) {
  const solute = K3(phiOf(c));
  const nC = c.nC; const W = freeWater(solute, c.W0, nC);
  const nFeOxD = Math.max(0, c.tot.FeOx - nC); const nKD = Math.max(0, c.tot.K - 3 * nC);
  const f = Math.min(nFeOxD, nKD / 3);                                                  // mol of K₃[Fe(C₂O₄)₃] in solution
  const kEx = Math.max(0, nKD - 3 * f);                                                 // mol of K⁺ beyond what the complex takes
  const liquorG = W * 1000 + f * MM.prodAnh + kEx * 80 + c.rest.SO4 * 0.096 + Math.max(0, c.rest.ox) * 0.09;
  const particles = 4 * f + 1.5 * kEx + (1.5 * (c.rest.SO4 + Math.max(0, c.rest.ox))) / 1000;
  return { W, solute, phi: phiOf(c), nFeOxD, f, kEx, liquorG, particles, crystalG: nC * MM.prod };
}

/** One step of the dish: the bath under it (or the air, or ice), the water it loses, the ethanol it loses, the light it sits in. */
function stepDish(c, env, h) {
  const room = env.roomC ?? ROOM_C; const comp = composition(c);
  let { tC, W0, evapKg, ethMl } = c;
  if (env.onBath) {
    const r = stepDishOnBath({ tC, waterKg: comp.W, particlesMol: comp.particles, liquorG: comp.liquorG + comp.crystalG, crystalG: comp.crystalG }, env.bathC ?? 100, h, room);
    tC = r.tC; W0 -= r.evapKg; evapKg += r.evapKg;
    if (ethMl > 0) ethMl *= Math.exp(-h / (tC > 60 ? 40 : 150));
  } else {
    tC = relax(tC, COOLING_TARGET(env.cooling, room), COOLING_TAU[env.cooling], h);
    if (ethMl > 0) ethMl *= Math.exp(-h / 4000);
  }
  /* Light on the liquid: it absorbs everything that reaches it, so the rate is the photon flux on the surface times Φ — and only while there is complex in solution. */
  let { tot, rest, photoMmol, co2 } = c;
  const flux = LIGHT[env.light ?? 'room'] ?? 0;
  if (flux > 0 && comp.nFeOxD > 1e-9) {
    const dn = Math.min(comp.nFeOxD * 1000, PHI * flux * 1e-6 * DISH_AREA_M2 * 1000 * h);
    tot = { ...tot, FeOx: tot.FeOx - dn / 1000 };
    rest = { ...rest, ox: rest.ox + 1.5 * dn };                                    // 3 oxalate leave the complex: one into the solid, half goes off as CO₂
    photoMmol += dn; co2 += dn;
  }
  const cr = stepCrystals({ tot, W0, nC: c.nC, nuclei: c.nuclei, seeded: c.seeded }, K3(phiOf({ ...c, ethMl, W0, nC: c.nC })), tC, h);
  let { dehHot, crystalsHotS } = c;
  if (cr.nC > 1e-6 && tC > 55 && comp.W < 0.003) { crystalsHotS += h; dehHot = 1 - (1 - dehHot) * Math.exp(-3e-4 * Math.exp((-100e3 / R_GAS) * (1 / (tC + 273.15) - 1 / 373.15)) * h); }
  return {
    ...c, tot, rest, W0, ethMl, evapKg, tC, nC: cr.nC, nuclei: cr.nuclei, seeded: cr.seeded, photoMmol, co2, dehHot, crystalsHotS,
    bulbC: readThermometer(c.bulbC, tC, h), elapsed: c.elapsed + h, hotS: c.hotS + (tC > 60 ? h : 0), bathS: c.bathS + (env.onBath ? h : 0), tMax: Math.max(c.tMax, tC),
    minWaterKg: Math.min(c.minWaterKg, freeWater(K3(0), W0, cr.nC)),
  };
}
const dishStep = (env) => (env.onBath ? 1 : Math.min(15, Math.max(2, COOLING_TAU[env.cooling] / 120)));
export function advanceDish(c, env, dt) {
  let s = c; let left = dt; const hMax = dishStep(env);
  while (left > 1e-9) { const h = Math.min(hMax, left); left -= h; s = stepDish(s, env, h); }
  return s;
}

export const scratch = (c) => (c.nC > 0 ? c : { ...c, seeded: true, nuclei: Math.max(c.nuclei, 1) });
export function addEthanol(c, mL, roomC = ROOM_C) {
  const comp = composition(c);
  const heat = DISH.massG * DISH.cp + comp.liquorG * 3.6 + comp.crystalG * 1.1;
  const tC = (heat * c.tC + mL * 0.79 * 2.4 * roomC) / (heat + mL * 0.79 * 2.4);
  return { ...c, ethMl: c.ethMl + mL, tC, bulbC: Math.min(c.bulbC, tC + 2) };
}
export function addWaterDish(c, mL, roomC = ROOM_C) {
  const comp = composition(c); const m = mL * 0.997;
  const heat = DISH.massG * DISH.cp + comp.liquorG * 3.6 + comp.crystalG * 1.1;
  const tC = (heat * c.tC + m * 4.18 * roomC) / (heat + m * 4.18);
  return { ...c, W0: c.W0 + m / 1000, tC, bulbC: Math.min(c.bulbC, tC + 2) };
}

/** The glass rod: a drop of the liquor on it, cooling to the room in seconds; do crystals show? Same nucleation as the dish's, integrated on a film. */
export const ROD = { filmKg: 4.0e-5, tau: 6, watchS: 60, quickS: 15 };
export function rodTest(c, roomC = ROOM_C) {
  const solute = K3(phiOf(c)); const liquidW = freeWater(solute, c.W0, c.nC);
  const k = Math.min(1, ROD.filmKg / Math.max(liquidW, 1e-6));
  const live = { K: Math.max(0, c.tot.K - 3 * c.nC), FeOx: Math.max(0, c.tot.FeOx - c.nC) };
  let film = newCrystals({ K: live.K * k, FeOx: live.FeOx * k }, liquidW * k);
  const sRoom = supersaturation(solute, film.tot, film.W0, 0, roomC);
  let t = 0; let tC = c.tC; let tFirst = null;
  while (t < ROD.watchS && tFirst === null) { tC = relax(tC, roomC, ROD.tau, 1); film = stepCrystals(film, solute, tC, 1); t += 1; if (film.nuclei >= 1) tFirst = t; }
  const look = tFirst === null ? 'none' : tFirst <= ROD.quickS ? 'crystals' : 'faint';
  return { tFirst, S: sRoom, look, positive: look === 'crystals', satC: saturationTemperatureC(solute, live, liquidW) };
}

/** What the dish looks like. */
export function dishView(c) {
  const comp = composition(c); const sizeMm = meanSizeMm(comp.solute, c.nC, c.nuclei);
  const conc = comp.f / Math.max(comp.W, 1e-4);                                        // mol/kg of complex
  const cl = liquidColour({ c: { Feox3: conc * 0.92, Feox2: conc * 0.08 } }, 1.4);
  const yellowMmol = c.photoMmol + c.junk.y; const brownMmol = c.junk.b;
  return {
    liquidMl: (comp.W * 1000) / 0.997 + comp.f * 1000 * 0.208 + (c.ethMl ?? 0), crystalG: comp.crystalG, sizeMm, nuclei: c.nuclei, colour: cl, conc, phi: comp.phi,
    turbid: Math.min(1, (yellowMmol * MM.fec2o4 + brownMmol * MM.feoh3) / 600), photoMmol: c.photoMmol, filmVisible: c.nC * MM.prod > 0.05 && c.tC > 45,
    yellowMmol, brownMmol,
  };
}

/* ── Isolation: filter, wash, dry ─────────────────────────────────────────── */
export const CAKE_LIQUOR_DENSITY = 1.1;

/**
 * Filter the dish. Besides the product the paper holds the mother liquor (with everything dissolved in it), whatever the transfer carried in as solid, and whatever the
 * ethanol, the cold and the concentration pushed out of solution along with the product: potassium sulphate (if the sulphate was not washed out of the ferrous oxalate)
 * and potassium oxalate (if there was more of it than the complex used).
 */
export function filterCake(c, roomC = ROOM_C) {
  const comp = composition(c); const phi = comp.phi; const solute = comp.solute;
  const sizeMm = meanSizeMm(solute, c.nC, c.nuclei);
  const crystalG = c.nC * MM.prod;
  const W = comp.W;                                                                      // kg of water in the liquor
  const kLeft = Math.max(0, c.tot.K - 3 * c.nC) * 1000;                                  // mmol K⁺ not in the product
  const so4 = c.rest.SO4;
  /* K₂SO₄: IP = [K⁺]²[SO₄²⁻] against K_sp = 4 m³, at the temperature of the dish and its ethanol. */
  const ksp1 = 4 * mK2SO4(Math.min(c.tC, 100), phi) ** 3;
  let xs = 0;
  if (W > 1e-6 && (kLeft / 1000 / W) ** 2 * (so4 / 1000 / W) > ksp1) {
    let lo = 0; let hi = Math.min(kLeft / 2, so4);
    for (let i = 0; i < 60; i += 1) { const mid = 0.5 * (lo + hi); if (((kLeft - 2 * mid) / 1000 / W) ** 2 * ((so4 - mid) / 1000 / W) > ksp1) lo = mid; else hi = mid; }
    xs = 0.5 * (lo + hi);
  }
  /* K₂C₂O₄·H₂O from the oxalate that is not the complex's (as K⁺ and C₂O₄²⁻; at a low pH it is hydrogen oxalate and does not count). */
  const oxFree = Math.max(0, c.rest.ox);
  const oxIon = c.fromBeaker.pH > 4.2 ? oxFree : oxFree * Math.max(0, Math.min(1, (c.fromBeaker.pH - 2.5) / 3));
  const ksp2 = 4 * mK2OX(Math.min(c.tC, 100), phi) ** 3;
  const kAfter = Math.max(0, kLeft - 2 * xs);
  let xo = 0;
  if (W > 1e-6 && (kAfter / 1000 / W) ** 2 * (oxIon / 1000 / W) > ksp2) {
    let lo = 0; let hi = Math.min(kAfter / 2, oxIon);
    for (let i = 0; i < 60; i += 1) { const mid = 0.5 * (lo + hi); if (((kAfter - 2 * mid) / 1000 / W) ** 2 * ((oxIon - mid) / 1000 / W) > ksp2) lo = mid; else hi = mid; }
    xo = 0.5 * (lo + hi);
  }
  const moisture = crystalG > 0 ? cakeMoisture(sizeMm) : 0;
  const liquorG = Math.min(comp.liquorG, moisture * crystalG);
  const share = comp.liquorG > 0 ? liquorG / comp.liquorG : 0;
  const motherG = comp.liquorG - liquorG;
  const fLiq = W * 1000 > 0 ? share : 0;
  return {
    crystalG, sizeMm, dehFrac: c.dehHot, photoMmol: 0, crustMmol: 0,
    imp: { k2so4: xs, k2ox: xo }, junk: { y: c.junk.y + c.photoMmol, b: c.junk.b }, fromPhoto: c.photoMmol, fromJunk: { ...c.junk },
    liq: {
      waterG: W * 1000 * fLiq, ethG: (c.ethMl * 0.79) * fLiq, k3: comp.f * 1000 * fLiq, kEx: (kLeft - 2 * xs - 2 * xo) * fLiq, so4: (so4 - xs) * fLiq, ox: (c.rest.ox - xo) * fLiq, fe2: c.rest.Fe2 * fLiq, feNot: c.rest.FeNot * fLiq,
    },
    mother: { liquorG: motherG, k3: comp.f * 1000 * (1 - fLiq), feNot: c.rest.FeNot * (1 - fLiq), fe2: c.rest.Fe2 * (1 - fLiq), waterG: W * 1000 * (1 - fLiq) },
    washLossG: 0, pressedG: 0, ovenMin: 0, tC: c.tC, phi,
  };
}

const wetG = (cake) => cake.liq.waterG + cake.liq.ethG;
/** A wash of `mL` of `kind` ('ethanol' | 'half' (1:1 ethanol–water) | 'icewater' | 'water'). */
export function washCake(cake, kind, mL) {
  if (kind === 'none' || mL <= 0 || cake.crystalG <= 0) return cake;
  const liquorMl = wetG(cake) / CAKE_LIQUOR_DENSITY;
  const trapped = trappedFraction(Math.max(cake.sizeMm, 0.02));
  const e = washDisplacement(mL, liquorMl) * (1 - trapped);
  const keep = 1 - e;
  const solventG = cakeMoisture(Math.max(cake.sizeMm, 0.02)) * cake.crystalG * (1 - trapped);
  const phi = kind === 'ethanol' ? 1 : kind === 'half' ? 0.5 : 0;
  const tW = kind === 'icewater' ? 2 : 22;
  /* What the wash dissolves of the crystals: its solubility at the wash's temperature and ethanol fraction, to 60 % of saturation as it runs through. */
  const loss = Math.min(cake.crystalG * 0.6, 0.6 * (sHyd(tW) / 100) * ethFactor(phi) * mL * 0.997 * (kind === 'ethanol' ? 0.4 : 1));
  const liq = {
    waterG: cake.liq.waterG * keep + (kind === 'ethanol' ? 0 : solventG * (1 - phi * 0.0) * (kind === 'half' ? 0.5 : 1)),
    ethG: cake.liq.ethG * keep + (kind === 'ethanol' ? solventG : kind === 'half' ? solventG * 0.5 : 0),
    k3: cake.liq.k3 * keep, kEx: cake.liq.kEx * keep, so4: cake.liq.so4 * keep, ox: cake.liq.ox * keep, fe2: cake.liq.fe2 * keep, feNot: cake.liq.feNot * keep,
  };
  const crystalG = Math.max(0, cake.crystalG - loss);
  /* K₂SO₄ and K₂C₂O₄ on the paper dissolve in a water wash; ethanol does not touch them. */
  const dissolveFrac = kind === 'ethanol' ? 0 : kind === 'half' ? 0.2 : Math.min(1, mL / 12);
  const imp = { k2so4: cake.imp.k2so4 * (1 - dissolveFrac), k2ox: cake.imp.k2ox * (1 - dissolveFrac) };
  return { ...cake, liq, imp, crystalG, sizeMm: cake.sizeMm * Math.cbrt(crystalG / Math.max(cake.crystalG, 1e-9)), washLossG: cake.washLossG + loss };
}

export const OVEN_C = 100;
export const DRY = { tauEthanol: 120, tauWater: 1500, ovenWater: 150, press: 0.8, kDeh100: 5.0e-4 };
/** Dry the cake: 'press' between folds of filter paper (once), 'air' for `minutes` in `light`, or 'oven' at 100 °C. Light acts on the surface of the powder for as long as it lies there. */
export function dryCake(cake, mode, minutes = 0, light = 'dark') {
  let c = cake;
  const s = minutes * 60;
  if (mode === 'press') {
    const keep = 1 - DRY.press;
    return { ...c, liq: { waterG: c.liq.waterG * keep, ethG: c.liq.ethG * keep, k3: c.liq.k3 * keep, kEx: c.liq.kEx * keep, so4: c.liq.so4 * keep, ox: c.liq.ox * keep, fe2: c.liq.fe2 * keep, feNot: c.liq.feNot * keep }, pressedG: c.pressedG + 1 };
  }
  if (mode === 'air') c = { ...c, liq: { ...c.liq, ethG: c.liq.ethG * Math.exp(-s / DRY.tauEthanol), waterG: c.liq.waterG * Math.exp(-s / DRY.tauWater) } };
  if (mode === 'oven') {
    const dehydrated = 1 - Math.exp(-s * DRY.kDeh100);
    c = { ...c, liq: { ...c.liq, ethG: 0, waterG: c.liq.waterG * Math.exp(-s / DRY.ovenWater) }, dehFrac: 1 - (1 - c.dehFrac) * (1 - dehydrated), ovenMin: c.ovenMin + minutes };
  }
  const flux = LIGHT[light] ?? 0;
  if (flux > 0 && s > 0) {
    const room = CRUST_MAX * (c.crystalG / MM.prod) * 1000 - c.crustMmol;                // mmol of surface the light can still reach
    const dn = Math.max(0, Math.min(room, PHI * flux * 1e-6 * PAPER_AREA_M2 * 1000 * s));
    c = { ...c, crustMmol: c.crustMmol + dn, photoMmol: c.photoMmol + dn };
  }
  return c;
}

/** What is on the paper, as masses (g). */
export function contents(cake) {
  const crystalG0 = cake.crystalG;
  const reduced = (cake.photoMmol * MM.prod) / 1000;                                     // product lost to the light on the surface
  const crystal = Math.max(0, crystalG0 - reduced) * (1 - cake.dehFrac * (3 * 0.018015 * 1000) / MM.prod);
  const photoSolid = (cake.photoMmol * MM.fec2o4) / 1000;
  const residue = {
    k3: (cake.liq.k3 * MM.prodAnh) / 1000, k2so4: (cake.imp.k2so4 * MM.k2so4) / 1000 + (cake.liq.so4 * MM.k2so4) / 1000, k2ox: (cake.imp.k2ox * MM.k2ox) / 1000 + (cake.liq.ox * 90.03) / 1000 + (cake.liq.kEx * 0) / 1000,
    fe: (cake.liq.fe2 * MM.fec2o4) / 1000 + (cake.liq.feNot * 250) / 1000, junkY: (cake.junk.y * MM.fec2o4) / 1000, junkB: (cake.junk.b * MM.feoh3) / 1000, photo: photoSolid,
  };
  const wet = cake.liq.waterG + cake.liq.ethG;
  const solids = crystal + residue.k3 + residue.k2so4 + residue.k2ox + residue.fe + residue.junkY + residue.junkB + residue.photo;
  const k3True = crystal + residue.k3;
  return { crystal, residue, wet, solids, total: solids + wet, k3True, purity: solids > 0 ? k3True / solids : 0, photoSolid };
}

/** The colour of the crystals as they lie on the paper: emerald, yellowed by Fe(II) oxalate and brown Fe(OH)₃, whitened by K₂SO₄ and a dry surface. */
export function crystalHex(cake) {
  const ct = contents(cake);
  const tot = Math.max(ct.solids, 1e-6);
  const yellow = Math.min(1, ((ct.residue.photo + ct.residue.junkY + ct.residue.fe) / tot) * 9);
  const brown = Math.min(1, (ct.residue.junkB / tot) * 12);
  const white = Math.min(1, ((ct.residue.k2so4 + ct.residue.k2ox) / tot) * 5 + cake.dehFrac * 1.2);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  let rgb = [0.18, 0.62, 0.34];
  rgb = mix(rgb, [0.78, 0.7, 0.22], yellow);
  rgb = mix(rgb, [0.5, 0.28, 0.12], brown);
  rgb = mix(rgb, [0.9, 0.93, 0.9], white * 0.8);
  return `#${rgb.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;
}
export function crystalWords(cake) {
  const ct = contents(cake); const size = cake.sizeMm; const tot = Math.max(ct.solids, 1e-6);
  const habit = size >= 2 ? 'large emerald-green crystals' : size >= 0.8 ? 'small emerald-green crystals' : size >= 0.25 ? 'a fine bright-green powder of tiny crystals' : 'a very fine, paste-like green powder';
  const tint = (ct.residue.photo + ct.residue.junkY + ct.residue.fe) / tot > 0.01 ? ' dusted with yellow' : '';
  const brown = ct.residue.junkB / tot > 0.005 ? ', with brown flecks' : '';
  const white = (ct.residue.k2so4 + ct.residue.k2ox) / tot > 0.01 ? ', mixed with white crystals' : '';
  const dull = cake.dehFrac > 0.15 ? ', gone dull and olive on the surface' : '';
  const wet = ct.wet / Math.max(ct.total, 1e-6) > 0.03 ? ', still wet' : '';
  return `${habit}${tint}${brown}${white}${dull}${wet}`;
}

/** The theoretical mass of K₃[Fe(C₂O₄)₃]·3H₂O for the Mohr's salt and potassium oxalate weighed: iron or potassium (three per complex) runs out first. */
export const theoreticalG = (nFeMmol, nKoxMmol) => (Math.min(nFeMmol, (2 * nKoxMmol) / 3) * MM.prod) / 1000;
export const reading = (trueG, seed, k = 0) => {
  const u = mulberry32((seed * 7919 + k * 104729 + Math.round(trueG * 1000)) >>> 0)();
  return Math.round((trueG + (u - 0.5) * 0.012) * 100) / 100;
};
