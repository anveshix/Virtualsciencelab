/** Two bonded metals of equal thickness. Pure. Lengths in mm, temperatures in °C. */
export const ROOM = 27;
/* alpha (per K), Young's modulus (GPa); the first metal of each pair is on top, so the strip curls upwards. */
const M = { invar: [1.2e-6, 141], brass: [19e-6, 100], steel: [12e-6, 200], copper: [17e-6, 120], aluminium: [23e-6, 70] };
export const PAIRS = {
  invarBrass: { label: 'Invar on brass', top: 'invar', bottom: 'brass' }, steelCopper: { label: 'Steel on copper', top: 'steel', bottom: 'copper' },
  steelBrass: { label: 'Steel on brass', top: 'steel', bottom: 'brass' }, brassAlum: { label: 'Brass on aluminium', top: 'brass', bottom: 'aluminium' },
  brassBrass: { label: 'Brass on brass', top: 'brass', bottom: 'brass' },
};
export const SCALES = { mm1: 1, mm05: 0.5, mm01: 0.1 };
export const dAlpha = (pair) => M[PAIRS[pair].bottom][0] - M[PAIRS[pair].top][0];
/** Timoshenko's curvature (1/mm) for equal layers, total thickness h: 24 Δα ΔT / (h (14 + n + 1/n)), n = ratio of moduli. */
export function curvature(pair, dT, h) {
  const p = PAIRS[pair]; const n = M[p.bottom][1] / M[p.top][1];
  return (24 * dAlpha(pair) * dT) / (h * (14 + n + 1 / n));
}
export const tipRise = (pair, dT, L, h) => { const k = curvature(pair, dT, h); return Math.abs(k) < 1e-12 ? 0 : (1 - Math.cos(k * L)) / k; };
/** The strip itself, as points (mm) from the clamp: an arc of curvature k. */
export const shape = (k, L, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const s = (L * i) / n; return Math.abs(k) < 1e-12 ? [s, 0] : [Math.sin(k * s) / k, (1 - Math.cos(k * s)) / k]; });

export const drawHidden = (rnd) => ({ zeroMm: 20 + rnd() * 6 });
export const freshBench = () => ({ pair: 'invarBrass', length: 100, thickness: 0.8, scale: 'mm05', flame: 80, T: ROOM, th: ROOM, bent: 0, zero: null });
export const tipNow = (s) => s.hidden.zeroMm + tipRise(s.pair, s.T - ROOM, s.length, s.thickness) + s.bent;

export function advance(s, dt) {
  const target = s.burner === 'lit' ? ROOM + s.flame : ROOM;
  const T = s.T + (target - s.T) * (1 - Math.exp(-dt / 20));
  const th = s.th + (T - s.th) * (1 - Math.exp(-dt / 5));
  const over = T - ROOM - 200;
  const bent = over > 0 ? Math.max(s.bent, 0.25 * tipRise(s.pair, over, s.length, s.thickness)) : s.bent;
  return { T, th, bent };
}

export function analyse(rows) {
  if (!rows.length) return { n: 0, dAlpha: NaN, flags: [], series: [] };
  const last = rows.at(-1); const mine = rows.filter((r) => r.key === last.key);
  const slope = mine.reduce((a, r) => a + r.dT * r.deflection, 0) / mine.reduce((a, r) => a + r.dT * r.dT, 0);
  const da = (4 * last.thickness * slope) / (3 * last.length ** 2);
  const flags = [];
  if (mine.length < rows.length) flags.push('Rows with another pair, length or thickness are left out of the graph.');
  if (rows.some((r) => r.truth.warmZero)) flags.push('The cold position was noted while the strip was still warm: every deflection is short by that much.');
  if (rows.some((r) => r.truth.unsteady)) flags.push('A reading was taken while the strip was still changing temperature.');
  if (rows.some((r) => r.truth.bent)) flags.push('The strip was overheated and did not come back: note its cold position again.');
  if (rows.some((r) => r.key === 'brassBrass@' + r.length + '@' + r.thickness)) flags.push('Two strips of the same metal expand alike and do not bend: a good control, no measurement.');
  else if (mine.some((r) => r.deflection < 8 * r.lc)) flags.push('The deflection is only a few scale divisions: use a longer or thinner strip, more heat or a finer scale.');
  const xmax = Math.max(...mine.map((r) => r.dT));
  return { n: rows.length, slope, dAlpha: da, flags, series: [{ name: 'deflection against ΔT', points: mine.map((r) => [r.dT, r.deflection]), line: [[0, 0], [xmax, slope * xmax]] }] };
}
