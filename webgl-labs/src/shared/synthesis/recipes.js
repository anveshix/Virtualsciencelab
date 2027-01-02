/** The four CBSE preparations as data plus their kinetics. Pure. Amounts mol, time min, temperature °C, mass g. */
const R = 8.314;
export const arr = (kRef, Ea, tC) => kRef * Math.exp((-Ea / R) * (1 / (tC + 273.15) - 1 / 298.15));
export const BATHS = { ice: { label: 'ice bath', T: 2, tau: 1.5 }, room: { label: 'on the bench', T: 25, tau: 5 }, warm: { label: 'water bath at 40 °C', T: 40, tau: 2 }, hot: { label: 'water bath at 75 °C', T: 75, tau: 2 } };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const take = (y, from, to, mol) => { const n = Math.min(mol, y[from]); y[from] -= n; if (to) y[to] += n; return n; };
const ml = (density, M) => (v) => (v * density) / M;
const grams = (M) => (v) => v / M;

/** Solubility, g per 100 mL, by linear interpolation. */
export function solubility(points, tC) {
  if (tC <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i += 1) if (tC <= points[i][0]) { const [x0, y0] = points[i - 1]; const [x1, y1] = points[i]; return y0 + ((y1 - y0) * (tC - x0)) / (x1 - x0); }
  return points.at(-1)[1];
}

const ETHANOL = (hot, cold25) => [[0, cold25 * 0.55], [25, cold25], [50, cold25 * 3], [hot, cold25 * 8]];

export const RECIPES = {
  acetanilide: {
    label: 'Acetanilide', product: { M: 135.17, mp: 114.3, colour: '#f3efe4' },
    amounts: [
      { field: 'a1', label: 'Aniline', unit: 'mL', min: 2, max: 8, step: 0.5, def: 5, mol: ml(1.022, 93.13) },
      { field: 'a2', label: 'Acetic anhydride', unit: 'mL', min: 2, max: 8, step: 0.5, def: 5.5, mol: ml(1.082, 102.09) },
    ],
    adds: [{ id: 'add1', label: 'Add the acetic anhydride', feeds: { Ac: 'a2' }, slow: 5 }],
    charge: (n) => ({ An: n.a1, Ac: 0, P: 0, Tar: 0 }),
    react(y, T, dt, n) {
      const r = Math.min(arr(0.5, 40e3, T) * Math.min(y.An, y.Ac) * dt, y.An, y.Ac);
      y.An -= r; y.Ac -= r; y.P += r;
      take(y, 'P', 'Tar', arr(0.0012, 85e3, T) * y.P * dt); take(y, 'An', 'Tar', arr(0.003, 85e3, T) * y.An * dt);
      return (45 * r) / Math.max(n.a1, 1e-6);
    },
    theoretical: (n) => Math.min(n.a1, n.a2),
    crude: (y) => ({ product: y.P * 135.17, byproduct: 0, start: y.An * 93.13 * 0.3, tar: y.Tar * 135.17, acid: 0 }),
    water: [[0, 0.33], [25, 0.56], [50, 1.0], [80, 3.5], [100, 5.5]],
    solvent: { name: 'hot water', points: null, hot: 95, min: 40, max: 250, def: 150, dryTau: 600 },
    losses: { filter: 0.09, recryst: 0.03 },
    maxT: 60,
  },
  dibenzal: {
    label: 'Dibenzalacetone', product: { M: 234.29, mp: 112, colour: '#f2cf2f' },
    amounts: [
      { field: 'a1', label: 'Benzaldehyde', unit: 'mL', min: 2, max: 8, step: 0.5, def: 5, mol: ml(1.044, 106.12) },
      { field: 'a2', label: 'Acetone', unit: 'mL', min: 0.6, max: 3.6, step: 0.2, def: 1.8, mol: ml(0.791, 58.08) },
      { field: 'a3', label: '10 % sodium hydroxide', unit: 'mL', min: 5, max: 30, step: 5, def: 20, mol: (v) => v },
    ],
    adds: [{ id: 'add1', label: 'Add benzaldehyde and acetone', feeds: { B: 'a1', A: 'a2' }, slow: 4 }],
    charge: () => ({ B: 0, A: 0, Mono: 0, Di: 0, Tar: 0 }),
    react(y, T, dt, n) {
      const base = clamp(n.a3 / 20, 0.25, 1.5);
      const r1 = Math.min(arr(0.35, 45e3, T) * base * Math.min(y.A, y.B) * dt, y.A, y.B); y.A -= r1; y.B -= r1; y.Mono += r1;
      const r2 = Math.min(arr(0.3, 45e3, T) * base * Math.min(y.Mono, y.B) * dt, y.Mono, y.B); y.Mono -= r2; y.B -= r2; y.Di += r2;
      take(y, 'B', null, arr(0.002, 70e3, T) * base * y.B * dt);                        // Cannizzaro takes benzaldehyde away
      take(y, 'Di', 'Tar', arr(0.0008, 80e3, T) * base * y.Di * dt);
      return (10 * (r1 + r2)) / Math.max(n.a1, 1e-6);
    },
    theoretical: (n) => Math.min(n.a1 / 2, n.a2),
    crude: (y) => ({ product: y.Di * 234.29, byproduct: y.Mono * 146.19, start: y.B * 106.12 * 0.2, tar: y.Tar * 234.29, acid: 0 }),
    water: [[0, 0.002], [100, 0.01]],
    solvent: { name: 'hot ethanol', points: ETHANOL(75, 1.6), hot: 75, min: 10, max: 120, def: 50, dryTau: 240 },
    losses: { filter: 0.3, recryst: 0.1 },
    maxT: 35,
  },
  nitro: {
    label: 'p-Nitroacetanilide', product: { M: 180.16, mp: 214, colour: '#f5e79a' },
    amounts: [
      { field: 'a1', label: 'Acetanilide', unit: 'g', min: 2, max: 8, step: 0.5, def: 5, mol: grams(135.17) },
      { field: 'a2', label: 'Nitrating mixture (conc. HNO₃ part)', unit: 'mL', min: 1.5, max: 5, step: 0.5, def: 2.5, mol: (v) => v * 0.0158 },
    ],
    adds: [{ id: 'add1', label: 'Add the nitrating mixture', feeds: { N: 'a2' }, slow: 8 }],
    charge: (n) => ({ An: n.a1, N: 0, P: 0, O: 0, Di: 0, Tar: 0 }),
    react(y, T, dt, n) {
      const r = Math.min(arr(0.4, 50e3, T) * Math.min(y.An, y.N) * dt, y.An, y.N);
      const ortho = clamp(0.07 + 0.006 * Math.max(0, T - 8), 0.07, 0.4);
      y.An -= r; y.N -= r; y.P += r * (1 - ortho); y.O += r * ortho;
      const d = Math.min(arr(0.004, 90e3, T) * Math.min(y.P, y.N) * dt, y.P, y.N); y.P -= d; y.N -= d; y.Di += d;
      take(y, 'An', 'Tar', arr(0.0006, 90e3, T) * y.An * dt);
      return (60 * r) / Math.max(n.a1, 1e-6);
    },
    theoretical: (n) => Math.min(n.a1, n.a2),
    crude: (y) => ({ product: y.P * 180.16, byproduct: y.O * 180.16, start: y.An * 135.17, tar: (y.Di * 225.16) + (y.Tar * 135.17), acid: 0.12 * (y.P + y.O) * 180.16 }),
    water: [[0, 0.01], [25, 0.03], [100, 0.4]],
    solvent: { name: 'hot ethanol', points: ETHANOL(78, 1.2), hot: 78, min: 20, max: 160, def: 80, dryTau: 240, coSoluble: true },
    losses: { filter: 0.33, recryst: 0.12 },
    maxT: 15,
  },
  yellow: {
    label: 'Aniline yellow (p-aminoazobenzene)', product: { M: 197.24, mp: 126, colour: '#e8961c' },
    amounts: [
      { field: 'a1', label: 'Aniline for the diazonium salt', unit: 'mL', min: 1, max: 5, step: 0.5, def: 2.5, mol: ml(1.022, 93.13) },
      { field: 'a2', label: 'Sodium nitrite', unit: 'g', min: 1, max: 4, step: 0.2, def: 2, mol: grams(69) },
      { field: 'a3', label: 'Aniline for coupling', unit: 'mL', min: 1, max: 5, step: 0.5, def: 3, mol: ml(1.022, 93.13) },
    ],
    adds: [{ id: 'add1', label: 'Add sodium nitrite (diazotise)', feeds: { N2: 'a2' }, slow: 5 }, { id: 'add2', label: 'Add aniline and sodium acetate (couple)', feeds: { An2: 'a3' }, slow: 3 }],
    charge: (n) => ({ An1: n.a1, N2: 0, Dz: 0, An2: 0, Ph: 0, Daab: 0, Dye: 0, Tar: 0 }),
    react(y, T, dt, n) {
      const r = Math.min(3 * Math.min(y.An1, y.N2) * dt, y.An1, y.N2); y.An1 -= r; y.N2 -= r; y.Dz += r;
      take(y, 'Dz', 'Ph', arr(0.035, 95e3, T) * y.Dz * dt);                              // the diazonium salt breaks down to phenol and nitrogen
      const c = Math.min(1.2 * Math.min(y.Dz, y.An2) * dt, y.Dz, y.An2); y.Dz -= c; y.An2 -= c; y.Daab += c;
      take(y, 'Daab', 'Dye', arr(0.05, 80e3, T) * y.Daab * dt);                          // rearrangement wants warmth
      take(y, 'Dye', 'Tar', arr(0.0008, 110e3, T) * y.Dye * dt);
      return (25 * r) / Math.max(n.a1, 1e-6);
    },
    theoretical: (n) => Math.min(n.a1, n.a2, n.a3),
    crude: (y) => ({ product: y.Dye * 197.24, byproduct: y.Daab * 197.24, start: (y.An2 * 93.13) * 0.1 + y.Ph * 94.11 * 0.4, tar: y.Tar * 197.24, acid: 0.06 * (y.Dye + y.Daab) * 197.24 }),
    water: [[0, 0.03], [25, 0.05], [100, 0.4]],
    solvent: { name: 'aqueous ethanol', points: ETHANOL(70, 0.9), hot: 70, min: 15, max: 140, def: 80, dryTau: 300 },
    losses: { filter: 0.38, recryst: 0.1 },
    maxT: 45,
  },
};
for (const r of Object.values(RECIPES)) r.solvent.points ??= r.water;
export const molesOf = (recipe, s) => Object.fromEntries(recipe.amounts.map((a) => [a.field, a.mol(s[a.field])]));
