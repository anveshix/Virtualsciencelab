/** Graph paper. Pure. Positions on the paper are in cm from the origin corner. */
export const CFG = { code: 'XI-PHY-ACT-A3', W: 16, H: 12, camera: { position: [0, 1.25, 3.7], fov: 40, target: [0, 0.92, 0], min: 1, max: 8 } };

export const DATASETS = {
  springLoad: { label: 'Spring: load and extension', x: { name: 'Load', unit: 'g', max: 300 }, y: { name: 'Extension', unit: 'cm', max: 6 }, xs: [50, 100, 150, 200, 250, 300], f: (x) => 0.0182 * x, noise: 0.05, err: 0.1, origin: true, law: 'extension = 0.0182 cm per gram × load' },
  pendulum: { label: 'Pendulum: length and period squared', x: { name: 'Length', unit: 'm', max: 1.4 }, y: { name: 'T²', unit: 's²', max: 6 }, xs: [0.4, 0.6, 0.8, 1.0, 1.2, 1.4], f: (x) => 4.027 * x, noise: 0.06, err: 0.12, origin: true, law: 'T² = 4.027 s²/m × L' },
  resistance: { label: 'Resistor: current and voltmeter reading', x: { name: 'Current', unit: 'A', max: 0.6 }, y: { name: 'Voltmeter', unit: 'V', max: 3.2 }, xs: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6], f: (x) => 4.7 * x + 0.16, noise: 0.025, err: 0.05, origin: false, law: 'V = 4.70 ohm × I + 0.16 V (the voltmeter had a zero error)' },
  thermistor: { label: 'Thermistor: temperature and resistance', x: { name: 'Temperature', unit: '°C', max: 80 }, y: { name: 'Resistance', unit: 'ohm', max: 1200 }, xs: [20, 30, 40, 50, 60, 70], f: (x) => 1000 * Math.exp(3500 * (1 / (x + 273.15) - 1 / 293.15)), noise: 6, err: 12, origin: false, curve: true, law: 'R = 1000 ohm × exp[3500 (1/T − 1/293)] — a curve, not a line' },
};
export const SCALE_FACTORS = { fill: 1, half: 2, quarter: 4 };

const nice = (v) => { const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 2.5, 4, 5, 10].map((m) => m * p).find((c) => c >= v - 1e-12); };
export const unitsPerCm = (max, cm, choice) => nice(max / cm) * SCALE_FACTORS[choice];
export function scales(s) {
  const d = DATASETS[s.dataset];
  return { ux: unitsPerCm(d.x.max, CFG.W, s.xScale), uy: unitsPerCm(d.y.max, CFG.H, s.yScale) };
}
export const pageRows = (s) => s.rows.filter((r) => r.dataset === s.dataset);
/** Where a plotted point sits on the paper, the pencil's small placement error included. */
export const position = (s, r) => { const { ux, uy } = scales(s); return { px: r.x / ux + r.dx, py: r.y / uy + r.dy }; };
/** The ruler's heights at the left and right edges (cm). */
export const ruler = (s) => ({ yl: s.origin === 'forced' ? 0 : s.left, yr: s.right });
/** The drawn line in data units. */
export function lineData(s) {
  const { ux, uy } = scales(s); const { yl, yr } = ruler(s);
  return { slope: ((yr - yl) * uy) / (CFG.W * ux), intercept: yl * uy };
}
/** The least-squares line for the plotted points, as the ruler heights that would lay it (used to check the bench, never shown). */
export function bestRuler(s) {
  const p = pageRows(s).map((r) => position(s, r)); const n = p.length;
  const sx = p.reduce((a, q) => a + q.px, 0); const sy = p.reduce((a, q) => a + q.py, 0); const sxx = p.reduce((a, q) => a + q.px * q.px, 0); const sxy = p.reduce((a, q) => a + q.px * q.py, 0);
  const m = (n * sxy - sx * sy) / (n * sxx - sx * sx); const c = (sy - m * sx) / n;
  return { left: c, right: c + m * CFG.W };
}

export function readRow(s, { g }) {
  const d = DATASETS[s.dataset]; const page = pageRows(s);
  if (s.rows.some((r) => r.dataset !== s.dataset)) return { refuse: ['mixed', 'This page already has another data set on it', 'Clear the notebook to start a fresh sheet.'] };
  if (page.length >= d.xs.length) return { refuse: ['all', 'All the points are on the paper', 'Now lay the ruler for the best line.'] };
  const x = d.xs[page.length]; const y = +s.hidden.y[s.dataset][page.length].toFixed(d.noise < 1 ? 3 : 1);
  return { row: { n: page.length + 1, dataset: s.dataset, x, y, err: d.err, yMin: +(y - d.err).toFixed(3), yMax: +(y + d.err).toFixed(3), bars: s.bars, dx: g() * 0.03, dy: g() * 0.03 } };
}

export function analyse(rows, state) {
  const d = DATASETS[state?.dataset ?? 'springLoad']; const page = rows.filter((r) => r.dataset === state?.dataset);
  const r = state?.result && state.result.dataset === state.dataset ? state.result : null;
  const used = page.length ? Math.min(1, Math.max(...page.map((q) => position(state, q).px)) / CFG.W) * Math.min(1, Math.max(...page.map((q) => position(state, q).py)) / CFG.H) : null;
  const flags = [];
  if (page.length && page.length < d.xs.length) flags.push('Plot every point, including any that look awkward.');
  if (page.length === d.xs.length && used < 0.5) flags.push('The points crowd into a corner: choose scales that spread them over most of the paper.');
  if (page.some((q) => q.bars === 'omitted')) flags.push('Without error bars you cannot say whether a line fits the data.');
  if (r?.method === 'ends') flags.push('That slope uses only two of your measurements: take it from two far-apart points ON THE LINE.');
  if (r && state.origin === 'forced' && !d.origin) flags.push('These readings do not pass through zero: forcing the line through the origin tilts it.');
  if (r && d.curve) flags.push('No straight line fits these points: the relation is curved. Draw a smooth curve, or plot ln R against 1/T.');
  else if (r && r.within < r.n - 1) flags.push('The line misses the error bars of several points: move the ruler.');
  return { n: page.length, used, result: r, flags };
}
