/** Ascending paper chromatography. Pure. Heights in cm from the bottom of the strip, times in s. */
export const PAPER = 15;
export const SOLVENTS = { petAcetone: { label: 'Petroleum ether : acetone 9:1', speed: 1.0 }, acetoneHcl: { label: 'Acetone : conc. HCl 8:2', speed: 0.85 }, butanol: { label: 'n-Butanol : ethanoic acid', speed: 0.55 } };
export const SPOTTING = { dabs: { label: 'small dabs, dried between', width: 0.3 }, drop: { label: 'one big drop', width: 1.2 } };
export const SPRAYS = { ferrocyanide: 'Potassium ferrocyanide', ammonia: 'Ammonia', thiocyanate: 'Ammonium thiocyanate', dmg: 'Dimethylglyoxime' };
const part = (name, colour, rf, developed = null) => ({ name, colour, rf, developed });
export const SAMPLES = {
  spinach: { label: 'Spinach leaf extract', kind: 'pigment', solvent: 'petAcetone', parts: [
    part('Carotene', '#e8890c', { petAcetone: 0.95, acetoneHcl: 0.97, butanol: 0.93 }), part('Pheophytin', '#6b6a2f', { petAcetone: 0.83, acetoneHcl: 0.93, butanol: 0.86 }),
    part('Xanthophyll', '#e3c23a', { petAcetone: 0.71, acetoneHcl: 0.9, butanol: 0.8 }), part('Chlorophyll a', '#1f7a4a', { petAcetone: 0.65, acetoneHcl: 0.88, butanol: 0.74 }),
    part('Chlorophyll b', '#8bc34a', { petAcetone: 0.45, acetoneHcl: 0.84, butanol: 0.66 }),
  ] },
  marigold: { label: 'Marigold petal extract', kind: 'pigment', solvent: 'petAcetone', parts: [
    part('Carotene', '#e8890c', { petAcetone: 0.95, acetoneHcl: 0.97, butanol: 0.93 }), part('Lutein', '#f0b429', { petAcetone: 0.62, acetoneHcl: 0.89, butanol: 0.78 }), part('Chlorophyll b', '#8bc34a', { petAcetone: 0.45, acetoneHcl: 0.84, butanol: 0.66 }),
  ] },
  hibiscus: { label: 'Hibiscus petal extract', kind: 'pigment', solvent: 'petAcetone', parts: [
    part('Carotene', '#e8890c', { petAcetone: 0.95, acetoneHcl: 0.97, butanol: 0.93 }), part('Anthocyanin', '#a8306b', { petAcetone: 0.08, acetoneHcl: 0.55, butanol: 0.28 }),
  ] },
  copperIron: { label: 'Cu²⁺ and Fe³⁺', kind: 'cation', solvent: 'acetoneHcl', parts: [
    part('Fe³⁺', '#d9a441', { petAcetone: 0.05, acetoneHcl: 0.86, butanol: 0.32 }, { ferrocyanide: '#1e3a8a' }), part('Cu²⁺', '#a5c8e4', { petAcetone: 0.03, acetoneHcl: 0.3, butanol: 0.14 }, { ammonia: '#1d4ed8', ferrocyanide: '#7c2d12' }),
  ] },
  nickelCobalt: { label: 'Co²⁺ and Ni²⁺', kind: 'cation', solvent: 'acetoneHcl', parts: [
    part('Co²⁺', '#f3c6dc', { petAcetone: 0.06, acetoneHcl: 0.54, butanol: 0.22 }, { thiocyanate: '#0e7490' }), part('Ni²⁺', '#cfe8d6', { petAcetone: 0.05, acetoneHcl: 0.47, butanol: 0.2 }, { dmg: '#be123c' }),
  ] },
};

const onBench = (s) => (s.strip === 'out' ? s.frontAtLift : s.strip === 'running' ? front(s) : 0);
/** Height of the solvent front (cm) after `runS` seconds: capillary rise, slowed as the column lengthens; faster evaporation with the lid off. */
export function front(s) {
  if (s.runS <= 0) return s.level;
  const climb = 2.9 * SOLVENTS[s.solvent].speed * Math.sqrt(s.runS / 60) * (s.lidOpen ? 0.75 : 1);
  return Math.min(PAPER - 0.2, s.level + climb);
}
/** The front as it can be seen: once the strip is out it evaporates and creeps back, unless a pencil line was drawn. */
export const seenFront = (s) => (s.pencil ?? (s.strip === 'out' ? Math.max(s.level, s.frontAtLift - Math.min(1.8, 0.025 * s.outS)) : front(s)));
export const submerged = (s) => s.level >= s.spotLine;

/** Where every component is, how wide its band is (metal ions tail far more than pigments) and what colour it shows. */
export function bands(s) {
  if (s.strip === 'plain') return [];
  const F = Math.max(0, onBench(s) - s.spotLine);
  const smear = s.smear ? 1.9 : 1;
  const w0 = SPOTTING[s.spotting].width;
  const faded = submerged(s) ? Math.max(0, 1 - s.washS / 45) : 1;
  return SAMPLES[s.sample].parts.map((p) => {
    const rf = Math.min(0.99, p.rf[s.solvent] * (s.lidEver ? 1.12 : 1));
    const d = submerged(s) ? 0 : rf * F;
    const developed = p.developed && s.sprays.map((r) => p.developed[r]).find(Boolean);
    const colour = developed ?? p.colour;
    const opacity = faded * (p.developed && !developed ? 0.35 : 0.92);
    return { name: p.name, d, y: s.spotLine + d, width: Math.sqrt(w0 * w0 + (SAMPLES[s.sample].kind === 'cation' ? 0.12 : 0.012) * d) * smear, colour, opacity, developed: Boolean(developed) };
  });
}
export const resolved = (s) => { const b = bands(s).sort((a, z) => a.d - z.d); return b.every((x, i) => i === 0 || x.d - b[i - 1].d >= (x.width + b[i - 1].width) / 2); };

export function analyse(rows) {
  if (!rows.length) return { n: 0, parts: [], flags: [], series: [] };
  const map = new Map();
  for (const r of rows) { if (r.component === '?') continue; const g = map.get(r.component) ?? { name: r.component, sum: 0, n: 0 }; g.sum += r.rf; g.n += 1; map.set(r.component, g); }
  const parts = [...map.values()].map((g) => ({ name: g.name, n: g.n, rf: g.sum / g.n })).sort((a, b) => b.rf - a.rf);
  const has = (f) => rows.some((r) => r.truth[f]);
  const flags = Object.entries({
    stray: 'A reading was not on any band: centre the cursor on the band.',
    open: 'The jar was left open: the paper dried as it ran, and the front and bands moved unevenly.',
    late: 'The front was marked late, after it had begun to evaporate: every Rf came out high.',
    unmarked: 'The front was never marked: it had started to disappear when measured.',
    smear: 'Spraying a wet or twice-sprayed strip smears the colours.',
    drop: 'A big drop of sample gives wide bands that run into each other.',
    wrong: 'That solvent suits the other kind of sample: the components hardly separate.',
    unresolved: 'Two bands overlap: they are not separated.',
    top: 'The front had run to the top of the paper: the fastest components were crowded there.',
  }).filter(([k]) => has(k)).map(([, t]) => t);
  return { n: rows.length, parts, flags, series: [] };
}
