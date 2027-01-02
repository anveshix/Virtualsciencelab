/**
 * Permanganate titrations as chemistry, kinetics and a hot plate — shared by every bench that runs
 * KMnO₄ out of a burette into something it oxidises. Pure: no React, no three, no store, no clock.
 *
 *   MnO₄⁻ + 8 H⁺ + 5 e⁻ → Mn²⁺ + 4 H₂O          the reaction the practical is built on (n = 5)
 *   MnO₄⁻ + 4 H⁺ + 3 e⁻ → MnO₂ + 2 H₂O          what it does instead when there is not enough acid (n = 3)
 *
 * What a flask does is not stoichiometry alone, and the bench does not pretend it is:
 *
 *   · OXALATE reacts slowly, and AUTOCATALYTICALLY — Mn²⁺, the product, is the catalyst. The first drop
 *     stays pink for a long time in a cold flask and fades in a few seconds in a hot one; every later
 *     drop fades faster than the one before, until the oxalate runs short and it slows again. Hot
 *     (60–70 °C) is the cure; much hotter and the acid itself decomposes. Fe²⁺ reacts at once.
 *   · The acid is not a spectator. Too little (a drop of it, or none) and permanganate stops at MnO₂ — a
 *     brown precipitate that takes 3 electrons, not 5, so the titre is too large and the colour is
 *     brown. HCl lets MnO₄⁻ oxidise chloride as well (extra titrant; a pink that will not stay); HNO₃
 *     oxidises the reductant before the titration does (too little titrant).
 *   · A drop that falls is a cloud under the tip, not the flask: it reacts at the rate the flask's
 *     reductant can reach it, and swirling is what blends it in.
 *   · The end point is the colour of ONE excess drop in the whole flask, judged by eye against whatever
 *     colour the flask already is (pale yellow Fe³⁺, brown MnO₂). The colours are Beer–Lambert spectra.
 *
 * Units: mL, mmol, mol/L, mEq (mmol of electrons), °C, s.
 */
import { absorbancePerCm, colourThrough, srgbToLab, deltaE } from '../chem/spectra.js';

export const R_GAS = 8.314;
export const DROP_ML = 0.05;                 // twenty to the mL
export const BURETTE_ML = 50;
export const PLUME_ML = 4;                   // the flask's contents a fresh drop meets first
export const FLASK_PATH_CM = 3;              // the depth of liquid a colour is judged through
export const AMBIENT_C = 25;
export const MAX_MEQ = 4.4;                  // the most reductant that 50 mL of 0.02 M KMnO₄ can titrate
export const RIM_ML = 0.09;                  // a dark meniscus is read at its upper rim: that is this far above the true level on the scale
export const PARALLAX_ML = { above: -0.1, level: 0, below: 0.1 };   // what the scale seems to say when the eye is not at the rim
export const FLUSH_ML = 0.2;                 // run to waste to clear the tip
export const VISIBLE_DE = 4;                 // the smallest colour difference the eye calls "a tinge"
export const HOLD_S = 30;                    // a pink that lasts this long is the end point

/** Time constants (s) for fresh titrant to be blended into the whole flask. */
export const MIX_TAU = { none: 60, swirl: 1.4, stir: 0.6 };
/** The rate (1/s) at which the flask's reductant reaches a drop that has just fallen: standing, swirled, stirred. */
export const CLOUD_KAPPA = { none: 0.05, swirl: 0.8, stir: 1.2 };

/** A hot plate: the watts that reach the flask, and what the flask loses to the room per kelvin. */
export const HEATER_W = 110;
export const LOSS_W_PER_K = 0.35;
export const GLASS_J_PER_K = 38;
export const WATER_J_PER_ML_K = 4.18;
export const BOIL_C = 99;

const arrAt = (kRef, Ea, tRef, tC) => kRef * Math.exp((Ea / R_GAS) * (1 / (tRef + 273.15) - 1 / (tC + 273.15)));
const arrhenius = (k25, Ea, tC) => arrAt(k25, Ea, 25, tC);

/* ── Species and what they look like ─────────────────────────────────────────── */

/** ε(λ) of permanganate: the 526 / 546 nm vibronic band that makes it magenta, and its shoulders. */
export const BANDS = {
  MnO4: [{ l0: 509, eps: 1250, sigma: 9 }, { l0: 526, eps: 2050, sigma: 9 }, { l0: 546, eps: 2000, sigma: 9 }, { l0: 567, eps: 1000, sigma: 10 }],
  Fe3: [{ l0: 350, eps: 10, sigma: 55 }],
  MnO2: [{ l0: 380, eps: 120, sigma: 150 }],
};

/** What the reductant is and how it reacts. kU / kA: uncatalysed and Mn²⁺-catalysed first-order rates at 25 °C (1/s and 1/(M·s)). */
export const REDUCTANTS = {
  oxalic: {
    id: 'oxalic', name: 'oxalic acid', nf: 2, kU: 1e-3, kA: 10, Ea: 75e3, Ks: 0.001,
    ka: 0.056,                                    // first dissociation: its own acidity, M
    hProduced: 1,                                 // H⁺ released per electron it gives
    induced: 0.02,                                // fraction of its permanganate that also oxidises Cl⁻ when it is there
    decomp: { k: 3e-5, at: 70, Ea: 130e3 },       // thermal decomposition, 1/s at `at` °C
    needsHeat: true,
  },
  mohr: {
    id: 'mohr', name: 'Mohr’s salt (Fe²⁺)', nf: 1, kU: 25, kA: 0, Ea: 30e3, Ks: 0.001,
    ka: 0, hProduced: 0, induced: 0.06, airOx: { k: 5e-7, Ea: 80e3 },
    needsHeat: false,
  },
};

/** The acid on the shelf: mmol of H⁺ per mL, whether it brings chloride, whether it is an oxidant. */
export const ACIDS = {
  h2so4: { id: 'h2so4', label: 'Dilute sulphuric acid (1 M)', short: 'H₂SO₄', hPerMl: 1.8, cl: 0, oxidises: 0 },
  hcl: { id: 'hcl', label: 'Dilute hydrochloric acid (1 M)', short: 'HCl', hPerMl: 1, cl: 1, oxidises: 0 },
  hno3: { id: 'hno3', label: 'Dilute nitric acid (1 M)', short: 'HNO₃', hPerMl: 1, cl: 0, oxidises: 1 },
  none: { id: 'none', label: 'No acid', short: 'none', hPerMl: 0, cl: 0, oxidises: 0 },
};
const K_CL = 4e-5;          // 1/s at 25 °C and 0.3 M chloride, for MnO₄⁻ + Cl⁻
const EA_CL = 70e3;
const K_HNO3 = 5e-6;        // 1/s at 25 °C: HNO₃ taking electrons from the reductant before the titration does
const EA_HNO3 = 60e3;

/* ── The flask's chemistry ─────────────────────────────────────────────────── */

/** Free H⁺ of a weak monoprotic acid of total concentration c (M): x² + Ka·x − Ka·c = 0. */
const weakH = (ka, c) => (ka > 0 ? 0.5 * (-ka + Math.sqrt(ka * ka + 4 * ka * c)) : 2e-4);

export const flaskVolume = ({ analyteMl, acidMl, liquid }) => analyteMl + acidMl + liquid;

/** What is in a flask before any permanganate: the reductant, its acid, nothing else. */
export function startFlask({ reductant, standardN, analyteMl, acid, acidMl }) {
  const r = REDUCTANTS[reductant]; const a = ACIDS[acid];
  const V0 = analyteMl + acidMl;
  const own = weakH(r.ka, (standardN / r.nf) * (analyteMl / V0)) * V0;
  return {
    pmB: 0, pmC: 0, redE: standardN * analyteMl, redE0: standardN * analyteMl, mn2: 0, mno2: 0, oxdE: 0, lostE: 0,
    hmmol: a.hPerMl * acidMl + own, cl: a.cl * acidMl, clE: 0,
  };
}

/** The fraction of a permanganate that stops at MnO₂, from the free acid: negligible above 0.15 M, most of it below 0.02 M. */
export const mno2Fraction = (hM) => 1 / (1 + (hM / 0.04) ** 3);

/**
 * Run the flask's chemistry forward by dt seconds. `ctx`: reductant id, acid id, tempC, V (mL), agitation, unmixed (mL).
 * Returns the new chemistry. Sub-stepped so a fast reaction cannot overshoot its own end.
 */
export function advance(c0, ctx, dt) {
  const r = REDUCTANTS[ctx.reductant]; const a = ACIDS[ctx.acid];
  const n = Math.max(1, Math.ceil(dt / 0.05)); const h = dt / n;
  const tau = MIX_TAU[ctx.agit]; const kappa = CLOUD_KAPPA[ctx.agit];
  let c = { ...c0 };
  for (let i = 0; i < n; i += 1) {
    const V = Math.max(1, ctx.V);
    /* The reductant that is left after the side reactions of this step. */
    let loss = 0;
    if (r.decomp) loss += arrAt(r.decomp.k, r.decomp.Ea, r.decomp.at, ctx.tempC);
    if (r.airOx) loss += arrhenius(r.airOx.k, r.airOx.Ea, ctx.tempC);
    loss += a.oxidises * arrhenius(K_HNO3, EA_HNO3, ctx.tempC);
    const lost = c.redE * (1 - Math.exp(-loss * h));
    c.redE -= lost; c.lostE += lost; if (r.id === 'mohr') c.oxdE += lost;

    /* The rate at which permanganate meets what it oxidises. */
    const redN = c.redE / V;
    const k = (arrhenius(r.kU, r.Ea, ctx.tempC) + arrhenius(r.kA, r.Ea, ctx.tempC) * (c.mn2 / V)) * (redN / (redN + r.Ks));
    const kC = 1 / (1 / Math.max(k, 1e-12) + 1 / kappa);
    const f = mno2Fraction(c.hmmol / V); const eqPer = 5 * (1 - f) + 3 * f;
    let dB = c.pmB * (1 - Math.exp(-k * h)); let dC = c.pmC * (1 - Math.exp(-kC * h));
    const need = (dB + dC) * eqPer;
    if (need > c.redE && need > 0) { const s = c.redE / need; dB *= s; dC *= s; }
    const used = dB + dC;
    c.pmB -= dB; c.pmC -= dC;
    c.redE -= used * eqPer; c.oxdE += used * eqPer;
    c.mn2 += used * (1 - f); c.mno2 += used * f;
    c.hmmol = Math.max(0, c.hmmol - used * ((1 - f) * (8 - 5 * r.hProduced) + f * (4 - 3 * r.hProduced)));

    /* Chloride: oxidised alongside (induced by the reduction) and on its own, which is what makes a pink fade in HCl. */
    if (a.cl > 0) {
      const clM = c.cl / V;
      const induced = Math.min(c.pmB + c.pmC, used * r.induced * Math.min(1, clM / 0.25));
      const kCl = arrhenius(K_CL, EA_CL, ctx.tempC) * (clM / 0.3);
      const sinkB = c.pmB * (1 - Math.exp(-kCl * h)); const sinkC = c.pmC * (1 - Math.exp(-kCl * h));
      const fromB = Math.min(c.pmB, induced + sinkB);
      c.pmB -= fromB; c.pmC = Math.max(0, c.pmC - sinkC); c.clE += (fromB + sinkC) * 5;
    }

    /* The cloud under the tip blends into the flask. */
    const mixed = c.pmC * (1 - Math.exp(-h / tau));
    c.pmC -= mixed; c.pmB += mixed;
  }
  return c;
}

/** The colour of a flask: what absorbs in it, through FLASK_PATH_CM, and the same flask without any permanganate (to judge a tinge against). */
export function flaskColour(c, V, reductant) {
  const fe = reductant === 'mohr' ? c.oxdE / V : 0;
  const base = [{ bands: BANDS.Fe3, conc: fe }, { bands: BANDS.MnO2, conc: c.mno2 / V }];
  const out = colourThrough(absorbancePerCm([...base, { bands: BANDS.MnO4, conc: c.pmB / V }]), FLASK_PATH_CM);
  const bare = colourThrough(absorbancePerCm(base), FLASK_PATH_CM);
  return { ...out, bare, dE: deltaE(srgbToLab(out.srgb), srgbToLab(bare.srgb)) };
}

/** The cloud under the tip: a few mL of flask meeting the unmixed titrant. */
export const plumeColour = (c, V, unmixed, reductant) => {
  const vol = PLUME_ML + unmixed;
  const fe = reductant === 'mohr' ? (c.oxdE / V) : 0;
  return colourThrough(absorbancePerCm([{ bands: BANDS.Fe3, conc: fe }, { bands: BANDS.MnO2, conc: c.mno2 / V }, { bands: BANDS.MnO4, conc: c.pmC / vol }]), FLASK_PATH_CM);
};

/** What a person calls the tinge: a colour difference against the flask without permanganate. */
export function tingeName(dE) {
  if (dE < 2) return 'no tinge';
  if (dE < 4) return 'a trace of pink';
  if (dE < 10) return 'faint pink';
  if (dE < 22) return 'pale pink';
  if (dE < 45) return 'pink';
  return 'deep magenta';
}

/* ── The hot plate ───────────────────────────────────────────────────────────── */

export const heatCapacity = (V) => V * WATER_J_PER_ML_K + GLASS_J_PER_K;

/** Temperature after dt seconds: the plate's watts in, the room's loss out, a flask that holds what it holds. */
export function stepTemp(tC, dt, { on, V }) {
  const C = heatCapacity(V); const n = Math.max(1, Math.ceil(dt / 0.25)); const h = dt / n;
  let t = tC;
  for (let i = 0; i < n; i += 1) t = Math.min(BOIL_C, t + ((on ? HEATER_W : 0) - LOSS_W_PER_K * (t - AMBIENT_C)) * h / C);
  return t;
}

/** Titrant at room temperature falling into the flask: heat-capacity-weighted mixing. */
export const mixTemp = (tC, V, dv) => (heatCapacity(V) * tC + dv * WATER_J_PER_ML_K * AMBIENT_C) / (heatCapacity(V) + dv * WATER_J_PER_ML_K);

/* ── The burette, and what a student reads off it ───────────────────────────── */

/** A burette is read to half its smallest graduation. */
export const roundRead = (mL, step = 0.05) => Math.round(mL / step) * step;

/** Where the dark liquid's upper rim stands on the scale for an eye at `eye`: true level, less the meniscus rise, plus parallax. */
export const rimReading = (trueMl, eye = 'level') => trueMl - RIM_ML + (PARALLAX_ML[eye] ?? 0);

/* ── The student's notebook ────────────────────────────────────────────────── */

/** The titre this flask would have used had it held 20 mL of 0.100 N: what makes two flasks comparable. */
export const normalisedTitre = ({ used, standardN, analyteMl }) => used * ((0.1 * 20) / (standardN * analyteMl));

/**
 * The titres a student may average: the largest set agreeing within 0.2 mL (after normalising to one flask), mean of the
 * normality each gives. rows: [{ used, standardN, analyteMl }].
 */
export function concordant(rows, span = 0.2) {
  const pts = rows.map((r, i) => ({ i, u: normalisedTitre(r) })).sort((a, b) => a.u - b.u);
  let best = [];
  for (let lo = 0; lo < pts.length; lo += 1) {
    let hi = lo; while (hi + 1 < pts.length && pts[hi + 1].u - pts[lo].u <= span + 1e-9) hi += 1;
    if (hi - lo + 1 > best.length) best = pts.slice(lo, hi + 1);
  }
  return best.map((p) => p.i);
}

/** N₁V₁ = N₂V₂: the normality of the permanganate from one titre. */
export const normalityFromTitre = ({ used, standardN, analyteMl }) => (standardN * analyteMl) / used;
