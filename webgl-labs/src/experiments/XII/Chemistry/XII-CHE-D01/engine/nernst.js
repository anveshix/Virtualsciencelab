/** A galvanic cell of two metals in their own salts. Pure. Concentrations mol/L, potentials volts, temperature °C. */
export const F = 96485; export const R = 8.314; export const ROOM = 25;
export const METALS = {
  zn: { label: 'Zinc', ion: 'Zn²⁺', E0: -0.763, z: 2, solution: '#e2e8f0', metal: '#b7bcc4' },
  fe: { label: 'Iron', ion: 'Fe²⁺', E0: -0.447, z: 2, solution: '#86efac', metal: '#71717a' },
  cu: { label: 'Copper', ion: 'Cu²⁺', E0: 0.342, z: 2, solution: '#3b82f6', metal: '#c2703a' },
  ag: { label: 'Silver', ion: 'Ag⁺', E0: 0.8, z: 1, solution: '#e2e8f0', metal: '#e5e7eb' },
};
export const CONCS = [0.001, 0.01, 0.1, 0.5, 1];
export const METERS = { digital: { label: 'Digital, 10 MΩ', resistance: 1e7, lc: 0.001 }, coil: { label: 'Moving coil, 2 kΩ', resistance: 2000, lc: 0.02 } };
/* Mean ionic activity coefficients at 25 °C: 2:2 sulphates and silver nitrate. */
const GAMMA = { 2: [[0.001, 0.70], [0.01, 0.39], [0.1, 0.15], [0.5, 0.063], [1, 0.044]], 1: [[0.001, 0.965], [0.01, 0.90], [0.1, 0.73], [0.5, 0.53], [1, 0.43]] };
export function gamma(z, c) {
  const t = GAMMA[z]; if (c <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i += 1) if (c <= t[i][0]) { const [c0, g0] = t[i - 1]; const [c1, g1] = t[i]; return g0 + ((g1 - g0) * Math.log(c / c0)) / Math.log(c1 / c0); }
  return t.at(-1)[1];
}
/** In 1 M KNO₃ the ionic strength, and so γ, hardly changes: concentrations then stand in for activities. */
export const activity = (metal, c, medium) => (medium === 'kno3' ? c : gamma(METALS[metal].z, c) * c);
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
export const electrons = (anode, cathode) => (METALS[anode].z * METALS[cathode].z) / gcd(METALS[anode].z, METALS[cathode].z);
/** [anode ion]^(n/z) / [cathode ion]^(n/z). */
export function quotient(s, ofActivities = false) {
  const n = electrons(s.anode, s.cathode);
  const a = ofActivities ? activity(s.anode, s.anodeConc, s.medium) : s.anodeConc; const c = ofActivities ? activity(s.cathode, s.cathodeConc, s.medium) : s.cathodeConc;
  return a ** (n / METALS[s.anode].z) / c ** (n / METALS[s.cathode].z);
}
export const standardEmf = (s) => METALS[s.cathode].E0 - METALS[s.anode].E0 - 1e-4 * (s.T - ROOM);
export const emf = (s) => standardEmf(s) - ((R * (s.T + 273.15)) / (electrons(s.anode, s.cathode) * F)) * Math.log(quotient(s, true));

/** Resistance of the cell (Ω): the bridge, and each half's solution (dilute water conducts poorly). */
const half = (c, medium) => (medium === 'kno3' ? 12 : 1 / (2.2e-4 * (c / 0.001) ** 0.82));
export const internalOhms = (s) => 150 + half(s.anodeConc, s.medium) + half(s.cathodeConc, s.medium);

/** What the voltmeter settles at: nothing without a bridge, less than the e.m.f. through a meter that draws current, less and unsteady with a tarnished strip. */
export function settles(s) {
  if (s.bridge === 'out') return 0;
  const tarnish = s.strips === 'tarnished' ? -0.045 + 0.008 * Math.sin(s.t * 1.7) + 0.004 * Math.sin(s.t * 4.3) : 0;
  const rm = METERS[s.meter].resistance;
  return (emf(s) + tarnish) * (rm / (rm + internalOhms(s)));
}

export const freshBench = () => ({ anode: 'zn', cathode: 'cu', anodeConc: 1, cathodeConc: 1, medium: 'kno3', meter: 'digital', strips: 'cleaned', target: ROOM, T: ROOM, V: 0 });

export function advance(s, dt) {
  const k = (tau) => 1 - Math.exp(-dt / tau);
  const T = s.T + (s.target - s.T) * k(60);
  return { T, V: s.V + (settles({ ...s, T }) - s.V) * k(s.bridge === 'out' ? 0.2 : 1.5) };          // an open circuit falls at once
}

export function analyse(rows) {
  if (!rows.length) return { n: 0, slope: NaN, E0: NaN, electrons: NaN, flags: [], series: [] };
  const groups = {};
  for (const r of rows) (groups[r.cell] ??= []).push(r);
  const mine = Object.values(groups).reduce((a, b) => (b.length > a.length ? b : a));
  const pts = mine.map((r) => [r.logRatio, r.emf]);
  const out = { n: rows.length, slope: NaN, E0: NaN, electrons: NaN, flags: [], series: [{ name: 'E against log₁₀(ratio)', points: pts }] };
  const distinct = new Set(mine.map((r) => r.logRatio.toFixed(2))).size;
  if (distinct >= 3) {
    const n = pts.length; const mx = pts.reduce((a, p) => a + p[0], 0) / n; const my = pts.reduce((a, p) => a + p[1], 0) / n;
    const sxx = pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0);
    out.slope = pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / sxx; out.E0 = my - out.slope * mx;
    const T = mine.reduce((a, r) => a + r.tempC, 0) / n + 273.15;
    out.electrons = (2.303 * R * T) / (F * -out.slope);
    const a = Math.min(...pts.map((p) => p[0])); const b = Math.max(...pts.map((p) => p[0]));
    out.series = [{ name: 'E against log₁₀(ratio)', points: pts, line: [[a, out.E0 + out.slope * a], [b, out.E0 + out.slope * b]] }];
  }
  const has = (f) => rows.some((r) => r.truth[f]);
  if (Object.keys(groups).length > 1) out.flags.push('Readings of different cells are mixed: only the biggest set is fitted.');
  if (new Set(mine.map((r) => Math.round(r.tempC / 3))).size > 1) out.flags.push('The temperature changed between readings: the Nernst slope depends on it.');
  if (has('unsteady')) out.flags.push('A reading was taken before the meter had settled.');
  if (has('tarnished')) out.flags.push('A tarnished strip reads low and unsteadily: clean both with emery paper.');
  if (has('loaded')) out.flags.push('A meter of low resistance draws current from the cell and reads below its e.m.f., the more so when the solutions are dilute.');
  if (has('coarse')) out.flags.push('A 0.02 V meter cannot resolve changes of 30 mV per tenfold.');
  if (has('water')) out.flags.push('In plain water the activity coefficients change with the concentration, so the line is flatter than Nernst’s: hold the ionic strength with an inert salt.');
  if (has('reversed')) out.flags.push('The metals are the wrong way round for a positive reading: the cathode must be the more positive metal.');
  if (distinct < 3) out.flags.push('Read at three or more different concentration ratios to draw the line.');
  return out;
}
