/**
 * Calorimetry of three mixings: a salt into water, an alkali into an acid, acetone into chloroform. Pure. Volumes cm³, masses g, temperatures °C, heat J.
 * Enthalpies are standard-table values in kJ/mol: per mole of solute, of water formed, or of liquid mixture.
 */
export const ROOM = 25;
export const C_WATER = 4.18;                                             // J g⁻¹ K⁻¹
export const CALORIMETERS = {
  polystyrene: { label: 'Polystyrene cup', w: 4, ua: 0.1, open: 0.25, wallTau: 3 },
  vacuum: { label: 'Vacuum flask', w: 12, ua: 0.02, open: 0.2, wallTau: 10 },
  glass: { label: 'Glass beaker', w: 55, ua: 0.9, open: 0.4, wallTau: 20 },
};
export const SCALES = { t1: 1, t05: 0.5, t01: 0.1 };
export const SALTS = {
  kno3: { label: 'KNO₃', M: 101.1, dH: 34.9, powder: '#f1f5f9', tint: null, tau: 8 },
  nh4cl: { label: 'NH₄Cl', M: 53.5, dH: 14.8, powder: '#f1f5f9', tint: null, tau: 6 },
  cuso4: { label: 'CuSO₄ (anhydrous)', M: 159.6, dH: -66.5, powder: '#e7e5e4', tint: '#0284c7', tau: 12 },
  cuso4_5h2o: { label: 'CuSO₄·5H₂O', M: 249.7, dH: 11.7, powder: '#2563eb', tint: '#0284c7', tau: 10 },
};
export const STRONG_NEUTRAL = -57.1;
export const ACIDS = { hcl: { label: 'HCl', ionisation: 0 }, ch3cooh: { label: 'CH₃COOH', ionisation: 1.7 } };   // energy spent ionising a weak partner
export const BASES = { naoh: { label: 'NaOH', ionisation: 0 }, nh4oh: { label: 'NH₄OH', ionisation: 5.6 } };
export const LIQUIDS = { acetone: { rho: 0.784, M: 58.08, c: 2.17 }, chloroform: { rho: 1.489, M: 119.38, c: 0.957 } };
export const MIXING_EQUIMOLAR = -1.9;

export const neutralH = (acid, base) => STRONG_NEUTRAL + ACIDS[acid].ionisation + BASES[base].ionisation;
export const mixingH = (x) => MIXING_EQUIMOLAR * 4 * x * (1 - x);
export function mixture(volume, fraction) {
  const va = volume * fraction; const vc = volume - va;
  const { acetone: a, chloroform: c } = LIQUIDS;
  const na = (va * a.rho) / a.M; const nc = (vc * c.rho) / c.M;
  return { va, vc, na, nc, x: na + nc ? na / (na + nc) : 0 };
}
/** Heat capacities (J/K) of what is in the cup (c1) and of what is added (c2). */
export function capacities(s, mode = s.mode) {
  if (mode === 'dissolution') return { c1: s.volume * C_WATER, c2: 0 };
  if (mode === 'neutralisation') return { c1: s.volume * C_WATER, c2: s.volume * C_WATER };
  const m = mixture(s.volume, s.fraction); const { acetone: a, chloroform: c } = LIQUIDS;
  return { c1: m.vc * c.rho * c.c, c2: m.va * a.rho * a.c };
}
export function molesOf(s, mode = s.mode) {
  if (mode === 'dissolution') return s.mass / SALTS[s.solute].M;
  if (mode === 'neutralisation') return (s.molarity * s.volume) / 1000;
  const m = mixture(s.volume, s.fraction); return m.na + m.nc;
}
/** Heat (J) the whole change gives to the contents; negative for a cooling one. */
export function heatOf(s, mode = s.mode) {
  if (mode === 'dissolution') return -molesOf(s, mode) * SALTS[s.solute].dH * 1000;
  if (mode === 'neutralisation') return -molesOf(s, mode) * neutralH(s.acid, s.base) * 1000;
  return -molesOf(s, mode) * mixingH(mixture(s.volume, s.fraction).x) * 1000;
}

export function advance(s, dt) {
  const { mode } = s; const k = (tau) => 1 - Math.exp(-dt / tau);
  const mixed = s.cup === 'mixed'; const stirring = s.stirrer === 'stirring';
  const cal = CALORIMETERS[s.calorimeter]; const Cw = cal.w * C_WATER;
  const { c1, c2 } = capacities(s); const Cl = Math.max(mixed ? c1 + c2 : c1, 1);
  let { T, Tw, T2, p, f, peak, since } = s;
  if (mixed) {
    const tau = mode === 'dissolution' ? SALTS[s.solute].tau : mode === 'neutralisation' ? 1.5 : 2;
    const dp = (1 - p) * k(stirring ? tau : tau * 10); p += dp;
    T += (heatOf(s) * dp) / Cl;
    f += (1 - f) * k(stirring ? 3 : 90);                                   // unstirred, the bulb sees only part of the change
    since += dt;
  }
  /* contents ↔ wall (exact for any size of step), wall → room, vapour off volatile liquids */
  const G = Cw / cal.wallTau; const Cr = (Cl * Cw) / (Cl + Cw); const q = (T - Tw) * (1 - Math.exp((-G * dt) / Cr)) * Cr;
  T -= q / Cl; Tw += q / Cw;
  Tw -= (Tw - ROOM) * k(Cw / (cal.ua + (s.lid === 'off' ? cal.open : 0)));
  if (mode === 'mixing' && Cl > 5) {
    const x = mixed ? mixture(s.volume, s.fraction).x : 0;
    T -= ((s.lid === 'off' ? 1 : 0.08) * (2.5 * x + (1 - x)) * dt) / Cl;
  }
  if (!mixed) {
    if (mode === 'mixing' && s.stopper === 'open') T2 += (ROOM - 3 - T2) * k(90);
    else if (s.place === 'bath') T2 += (T - T2) * k(30);
    else T2 += (ROOM - T2) * k(1500);
  }
  const local = mixed ? s.datum + (T - s.datum) * f : T;
  const th = s.th + (local - s.th) * k(4); const th2 = s.th2 + (T2 - s.th2) * k(4);
  const out = { T, Tw, T2, p, f, since, th, th2, peak: mixed ? Math.max(peak, Math.abs(th - s.datum)) : 0 };
  if (mixed && Math.floor(since / 3) > Math.floor(s.since / 3) && s.trace.length < 200) {
    out.trace = [...s.trace, [Math.round(since), +th.toFixed(3)]];
    out.traceSeries = [{ name: 'thermometer', points: out.trace, connect: true }];
  }
  return out;
}

const FAULTS = {
  incomplete: 'The temperature was read before the change was complete: the change recorded is short.',
  moving: 'The thermometer was still moving when read.',
  past: 'Read after the temperature had passed its extreme: heat had already leaked away.',
  unstirred: 'Not stirred: the thermometer saw only part of the change.',
  open: 'The calorimeter was left uncovered and lost heat.',
  uncorrected: 'The calorimeter’s water equivalent was ignored: the value is too small in magnitude.',
  glass: 'A glass beaker soaks up and leaks much more heat than a polystyrene cup.',
  small: 'The change was only a few thermometer divisions: use a finer thermometer or a bigger quantity.',
  unequal: 'The two liquids did not start at the same temperature: stand them in a water bath first.',
  evaporated: 'The acetone was left unstoppered: evaporation cooled it before it was mixed.',
  bench: 'Acetone and chloroform vapour on the open bench: this is fume cupboard work.',
};

export function analyse(rows) {
  if (!rows.length) return { n: 0, groups: [], flags: [], series: [] };
  const map = new Map();
  for (const r of rows) { const g = map.get(r.key) ?? { key: r.key, label: r.group, x: r.x, sum: 0, n: 0 }; g.sum += r.enthalpyKJ; g.n += 1; map.set(r.key, g); }
  const groups = [...map.values()].map((g) => ({ key: g.key, label: g.label, x: g.x, n: g.n, mean: g.sum / g.n }));
  const flags = Object.entries(FAULTS).filter(([k]) => rows.some((r) => r.truth[k])).map(([, text]) => text);
  const series = rows[0].x === undefined ? [] : [{ name: 'ΔH of mixing', points: groups.map((g) => [g.x, g.mean]) }];
  return { n: rows.length, groups, flags, series };
}
