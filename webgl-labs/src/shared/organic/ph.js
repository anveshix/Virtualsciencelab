/**
 * The proton balance of a tube of the organic bench, solved for [H⁺].
 *
 * What is kept is not "an acid" and "a base" but the charge: Na (mmol of strong-base cation: Na⁺, K⁺), Xs (mmol of strong-acid anion: Cl⁻, NO₃⁻, ½SO₄²⁻,
 * tartrate) and the TOTALS of the weak acids present, each split between its protonated and deprotonated forms by its own pKa. The solution is neutral
 * as a whole, so the proton balance IS the charge balance:
 *
 *      [H⁺]V + Na + Σ T_c · z̄_c([H⁺]) = Xs + [OH⁻]V
 *
 * with z̄_c the mean charge of the weak acid c at that [H⁺]. Every term rises with [H⁺], so the root is found by bisection in log₁₀[H⁺]. Metal ions that
 * hydrolyse (Fe³⁺, Cu²⁺, Ce⁴⁺, Zn²⁺, Ag⁺) are left out of the balance; their reagents are made to be neutral or are given the free acid they are sold with.
 */

export const KW = 1e-14;

/** pKa ladders and the charge of the most protonated form. */
export const WEAK = {
  acetic: { pKa: [4.76], z0: 0 },         // CH₃COOH / CH₃COO⁻
  phenol: { pKa: [9.99], z0: 0 },         // C₆H₅OH / C₆H₅O⁻
  naphthol: { pKa: [9.51], z0: 0 },       // β-naphthol
  nitrite: { pKa: [3.35], z0: 0 },        // HNO₂ / NO₂⁻
  carbonate: { pKa: [6.35, 10.33], z0: 0 }, // H₂CO₃* / HCO₃⁻ / CO₃²⁻
  aniline: { pKa: [4.6], z0: 1 },         // C₆H₅NH₃⁺ / C₆H₅NH₂
  ammonia: { pKa: [9.25], z0: 1 },        // NH₄⁺ / NH₃
  formate: { pKa: [3.75], z0: 0 },        // HCOOH / HCOO⁻ (the haloform's by-product)
};

/** Fractions of each protonation state of a ladder at [H⁺] = h: α₀ (most protonated) … αₘ. */
export function fractions(pKa, h) {
  const terms = [1];
  let prod = 1;
  for (const p of pKa) { prod *= 10 ** -p / h; terms.push(prod); }
  const s = terms.reduce((a, b) => a + b, 0);
  return terms.map((t) => t / s);
}

/** Mean charge of weak acid `c` at h. */
export function meanCharge(c, h) {
  const { pKa, z0 } = WEAK[c];
  return fractions(pKa, h).reduce((a, f, j) => a + f * (z0 - j), 0);
}

/** pH of a tube from its component totals `n` (mmol) in `V` mL of water. Neutral for an empty one. */
export function solvePH(n, V) {
  if (V <= 0.01) return 7;
  const comps = Object.keys(WEAK).filter((k) => (n[k] ?? 0) > 1e-12);
  const na = (n.Na ?? 0) + (n.ArN2 ?? 0); const xs = n.Xs ?? 0;     // the diazonium ion is a strong cation too
  const f = (lh) => {
    const h = 10 ** lh;
    let q = h * V + na - xs - (KW / h) * V;
    for (const c of comps) q += n[c] * meanCharge(c, h);
    return q;
  };
  let lo = 1.5; let hi = -15;                      // log₁₀[H⁺]: f(lo) > 0 > f(hi), from pH −1.5 to 15
  for (let i = 0; i < 80; i += 1) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) lo = mid; else hi = mid;
  }
  return -(lo + hi) / 2;
}

/** Fraction of weak acid `c` in its j-th deprotonated form at pH. */
export const fractionAt = (c, pH, j = 0) => fractions(WEAK[c].pKa, 10 ** -pH)[j];
