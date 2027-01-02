/**
 * ferrisol.js — the solution chemistry of potassium ferric oxalate, solved, not looked up. Pure: no React, no three, no store, no clock.
 *
 * What is in the beaker is a number of millimoles of each thing put in (K⁺, NH₄⁺, SO₄²⁻, oxalate in all its forms, iron(II), iron(III)) and a volume.
 * Everything a student can see — the pH of the paper, the colour of the liquid, the yellow ferrous oxalate, the brown iron(III) hydroxide, the clear green
 * of [Fe(C₂O₄)₃]³⁻ — is a consequence of two balances solved together for the two unknowns that matter, the hydrogen-ion activity h and the free oxalate x:
 *
 *   oxalate  C_ox = x + [Hox⁻] + [H₂ox] + [Feox] + 2[Feox₂] + 3[Feox₃] + [Fe(II)ox] + 2[Fe(II)ox₂] + (solid FeC₂O₄)
 *   charge   Σ z c = 0                       (this is the proton balance: an acid is an anion without its cation)
 *
 * with mass action for the acids (pKa 1.25 and 4.27 for oxalic, 1.99 for HSO₄⁻), the three iron(III) oxalato complexes (log β 9.4, 16.2, 20.2),
 * Fe(OH)₃ (a(Fe³⁺) = 10^3.2 a(H⁺)³), FeC₂O₄ (K_sp 10^−6.7) and Davies activities from the ionic strength it finds. The constants are those of the qualitative
 * kit (shared/qualitative/ions.js), which solves the same system by a general Newton method that takes seconds and fails on the half-oxidised mixture;
 * this solver nests two bisections, each on a quantity that is monotone in its unknown, so it cannot fail to converge and takes about a millisecond.
 * verify.mjs holds it to the general solver wherever that one finishes.
 *
 * Fe(OH)₃ may be held at an amount the caller gives (`fe3s`): a gelatinous precipitate dissolves at a rate, not at once, and the liquid it is dissolving
 * into is not saturated. Where the iron(III) in solution would pass saturation the excess comes out regardless.
 */
import { activityAt } from '../../../../../shared/chem/aqueous.js';
import { kAt } from '../../../../../shared/equilibria/speciate.js';
import { absorbancePerCm, colourThrough } from '../../../../../shared/chem/spectra.js';
import { BANDS as ION_BANDS } from '../../../../../shared/qualitative/ions.js';

export const K = {
  hox: 10 ** 4.266, h2ox: 10 ** 5.518, hso4: 10 ** 1.99,
  b1: 10 ** 9.4, b2: 10 ** 16.2, b3: 10 ** 20.2,
  feoh3: 10 ** 3.2, fec2o4: 10 ** -6.7,
  f2b1: 10 ** 3.0, f2b2: 10 ** 4.7, f2so4: 10 ** 2.2,
};
/** g/mol of what comes out of this solution. */
export const M_SOLID = { FeC2O4: 179.89, FeOH3: 106.87 };
/* The tris(oxalato)ferrate(III) ion is green because its charge-transfer edge runs from the ultraviolet well into the blue (about 1100 L/mol/cm at 365 nm, 30 at 480 nm)
   and its d–d band is a weak one in the red, so the window around 520–580 nm is the part of the spectrum it lets through: lime at 0.1 M, emerald at 0.5 M. */
export const BANDS = {
  Feox: ION_BANDS.Feox, Feox2: ION_BANDS.Feox2, Fe2: ION_BANDS.Fe2, Fe3: ION_BANDS.FeOH2,
  Feox3: [{ l0: 370, eps: 1300, sigma: 40 }, { l0: 690, eps: 8, sigma: 60 }],
};

const gamma25 = activityAt(25);

/** Everything in the beaker at (h, x) for given activity coefficients; returns the oxalate and charge balances and the parts. */
function at(h, x, g, T) {
  const [g1, g2, g3] = g;
  const { C, fixedSolid, kw, khso4 } = T;
  const hox = K.hox * h * g2 * x / g1;
  const h2ox = K.h2ox * h * h * g2 * x;
  const oh = kw / (h * g1);
  const gx = g2 * x;
  const P3 = 1 + K.b1 * g3 * gx / g1 + K.b2 * g3 * gx * gx / g1 + K.b3 * gx * gx * gx;
  const fsat = K.feoh3 * h * h * h / g3;
  const hso4Pre = khso4 * h * g2 / g1;
  let fe3Liquid = C.Fe3 - (fixedSolid ?? 0);
  let fe3Solid = fixedSolid ?? 0;
  if (fe3Liquid > fsat * P3) { fe3Solid = C.Fe3 - fsat * P3; fe3Liquid = fsat * P3; }
  fe3Liquid = Math.max(0, fe3Liquid);
  const f = fe3Liquid / P3;
  const feox = K.b1 * g3 * f * gx / g1;
  const feox2 = K.b2 * g3 * f * gx * gx / g1;
  const feox3 = K.b3 * f * gx * gx * gx;
  const so4Free = C.SO4 / (1 + hso4Pre);
  const P2 = 1 + K.f2b1 * g2 * gx + K.f2b2 * gx * gx + K.f2so4 * g2 * g2 * so4Free;
  const f2sat = K.fec2o4 / (gx * g2);
  let f2; let fe2Solid = 0;
  if (C.Fe2 > f2sat * P2) { f2 = f2sat; fe2Solid = C.Fe2 - f2sat * P2; } else f2 = C.Fe2 / P2;
  const fe2ox = K.f2b1 * g2 * f2 * gx; const fe2ox2 = K.f2b2 * f2 * gx * gx; const fe2so4 = K.f2so4 * g2 * g2 * f2 * so4Free;
  const hso4 = C.SO4 * hso4Pre / (1 + hso4Pre);
  const so4 = C.SO4 - hso4;
  const oxAcc = x + hox + h2ox + feox + 2 * feox2 + 3 * feox3 + fe2ox + 2 * fe2ox2 + fe2Solid;
  const pos = C.K + C.NH4 + h / g1 + 2 * f2 + 3 * f + feox;
  const neg = oh + hox + 2 * x + 2 * so4 + hso4 + feox2 + 3 * feox3 + 2 * fe2ox2;
  return { oxAcc, pos, neg, hox, h2ox, oh, f, feox, feox2, feox3, f2, fe2ox, fe2ox2, fe2so4, so4, hso4, fe3Solid, fe2Solid };
}

/** The free oxalate for a given h: bisection on ln x (the oxalate accounted for rises with x). */
function solveX(h, g, T, x0) {
  let lo = Math.log(1e-30); let hi = Math.log(Math.max(T.C.ox * 2, 1e-12));
  if (at(h, Math.exp(lo), g, T).oxAcc > T.C.ox) return Math.exp(lo);
  for (let i = 0; i < 46; i += 1) {
    const mid = 0.5 * (lo + hi);
    if (at(h, Math.exp(mid), g, T).oxAcc > T.C.ox) hi = mid; else lo = mid;
  }
  return Math.exp(0.5 * (lo + hi));
}

/** Ionic strength of what was found. */
const strength = (r, C, h, g1, x) => 0.5 * (C.K + C.NH4 + h / g1 + 4 * r.f2 + 9 * r.f + r.feox + 4 * x + 4 * r.so4 + r.hso4 + r.hox + r.feox2 + 9 * r.feox3 + 4 * r.fe2ox2 + r.oh);

/**
 * @param sol { V: mL, mmol: { K, NH4, SO4, ox, Fe2, Fe3 }, fe3s?: mmol of Fe(OH)₃ held as solid }
 * @returns { pH, I, x, c: mol/L of each species, solids: { FeC2O4, FeOH3 } mmol, ok }
 */
export function solve(sol, tC = 25, guess = null) {
  const V = Math.max(sol.V, 1e-3) / 1000;
  const m = sol.mmol;
  const C = { K: (m.K ?? 0) / 1000 / V, NH4: (m.NH4 ?? 0) / 1000 / V, SO4: (m.SO4 ?? 0) / 1000 / V, ox: (m.ox ?? 0) / 1000 / V, Fe2: (m.Fe2 ?? 0) / 1000 / V, Fe3: (m.Fe3 ?? 0) / 1000 / V };
  const T = { C, fixedSolid: sol.fe3s !== undefined && sol.fe3s !== null ? sol.fe3s / 1000 / V : null, kw: kAt(-13.995, 55.8, tC), khso4: K.hso4 };
  let I = guess?.I ?? 0.3; let out = null;
  for (let k = 0; k < 5; k += 1) {
    const g1 = gamma25(1, I); const g2 = gamma25(2, I); const g3 = gamma25(3, I); const g = [g1, g2, g3];
    /* charge balance: bisection on log10 h; positives minus negatives rises with h */
    let lo = -14.5; let hi = 1.0; let x = 1e-6;
    const q = (lh) => { const h = 10 ** lh; x = solveX(h, g, T); const r = at(h, x, g, T); return { r, v: (r.pos - r.neg) / Math.max(r.pos + r.neg, 1e-12), h, x }; };
    let ql = q(lo); let qh = q(hi);
    if (ql.v > 0) { out = ql; } else if (qh.v < 0) { out = qh; } else {
      for (let i = 0; i < 46; i += 1) {
        const mid = 0.5 * (lo + hi); const qm = q(mid);
        if (qm.v > 0) hi = mid; else lo = mid;
        out = qm;
      }
    }
    const Inew = strength(out.r, C, out.h, g1, out.x);
    const done = Math.abs(Inew - I) < 1e-4 * Math.max(Inew, 0.01);
    I = 0.5 * (I + Inew);
    if (done) break;
  }
  const { r, h, x } = out;
  const mmolOf = (c) => c * V * 1000;
  const c = { ox: x, Hox: r.hox, H2ox: r.h2ox, OH: r.oh, Fe3: r.f, Feox: r.feox, Feox2: r.feox2, Feox3: r.feox3, Fe2: r.f2, Fe2ox: r.fe2ox, Fe2ox2: r.fe2ox2, Fe2so4: r.fe2so4, SO4: r.so4, HSO4: r.hso4 };
  return { pH: -Math.log10(h), h, I, x, c, solids: { FeC2O4: mmolOf(r.fe2Solid), FeOH3: mmolOf(r.fe3Solid) }, V: V * 1000, ok: true };
}

/** What colours the liquid, through `pathCm` of it: { linear, srgb } — the same Beer–Lambert chain as the qualitative tube. */
export function liquidColour(sp, pathCm = 1.4) {
  const parts = Object.entries(BANDS).map(([id, bands]) => ({ bands, conc: id === 'Fe3' ? sp.c.Fe3 : (sp.c[id] ?? 0) })).filter((p) => p.conc > 1e-9 && p.bands.length);
  return colourThrough(absorbancePerCm(parts), pathCm);
}
