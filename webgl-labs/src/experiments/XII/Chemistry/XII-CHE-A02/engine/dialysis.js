/** An electrolyte diffusing out of a bag of sol into water. Pure. Concentrations mmol/L, time s, temperature °C. */
export const C0 = 20; export const AGNO3_MM = 2; export const SAMPLE_ML = 1;
export const MEMBRANES = { parchment: { label: 'Parchment', tau: 30 }, cellophane: { label: 'Cellophane', tau: 45 }, torn: { label: 'Parchment, torn', tau: 8, torn: true } };
export const BAGS = { small: { label: 'small', factor: 0.75, ml: 10 }, medium: { label: 'medium', factor: 1, ml: 20 }, large: { label: 'large', factor: 1.35, ml: 40 } };
export const OUTER_ML = 500;
const viscosity = (T) => 2.414e-5 * 10 ** (247.8 / (T + 273.15 - 140));                          // Pa·s, water
/** Time constant, minutes: a bigger bag, a still beaker or colder (stickier) water all slow it. */
export const tauMin = (s) => MEMBRANES[s.membrane].tau * BAGS[s.bag].factor * (s.stirred ? 1 : 1.5) * (298.15 / (s.temp + 273.15)) * (viscosity(s.temp) / viscosity(25));

export function advance(s, dt) {
  if (s.bagState !== 'immersed') return null;
  const tau = tauMin(s) * 60; const flow = s.water === 'running';
  const gap = s.Cin - s.Cout; const moved = gap * (1 - Math.exp(-dt / tau));
  const Cin = s.Cin - moved;
  let Cout = s.Cout + moved * (BAGS[s.bag].ml / OUTER_ML) * 1;
  if (flow) Cout *= Math.exp(-dt / 40);
  const escaped = MEMBRANES[s.membrane].torn ? s.escaped + (1 - s.escaped) * (1 - Math.exp(-dt / 900)) : s.escaped;
  const bare = Cin < 0.1 ? s.bare + dt : s.bare;
  return { Cin, Cout, escaped, runS: s.runS + dt, bare, coagulated: s.coagulated || bare > 3600 };
}
export const titreMl = (C) => (C * SAMPLE_ML) / AGNO3_MM;

export function analyse(rows) {
  if (!rows.length) return { n: 0, tau: NaN, flags: [], series: [] };
  const usable = rows.filter((r) => r.insideMm > 0.15);
  const pts = usable.map((r) => [r.timeMin, r.lnC]);
  const out = { n: rows.length, tau: NaN, flags: [], series: [{ name: 'ln C against t', points: pts }] };
  const span = pts.length ? Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0])) : 0;
  if (pts.length >= 3 && span > 0) {
    const n = pts.length; const mx = pts.reduce((a, p) => a + p[0], 0) / n; const my = pts.reduce((a, p) => a + p[1], 0) / n;
    const slope = pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0);
    out.tau = -1 / slope;
    const xs = pts.map((p) => p[0]); const a = Math.min(...xs); const b = Math.max(...xs);
    out.series = [{ name: 'ln C against t', points: pts, line: [[a, my + slope * (a - mx)], [b, my + slope * (b - mx)]] }];
  }
  const has = (f) => rows.some((r) => r.truth[f]);
  if (new Set(rows.map((r) => r.set)).size > 1) out.flags.push('Readings with different membranes, bags or temperatures are mixed together.');
  if (has('stale')) out.flags.push('The outer water was not changed: the removal stalls as the two sides approach each other, and the graph bends.');
  if (has('torn')) out.flags.push('The membrane is torn: the colloid itself is escaping. Shine a torch through the outer water.');
  if (has('coagulated')) out.flags.push('Dialysed too long: stripped of its stabilising ions, the sol has coagulated.');
  if (pts.length < 3) out.flags.push('Take at least three well-spaced readings for the graph.');
  else if (span < 30) out.flags.push('Readings bunched in time leave the slope poorly determined.');
  return out;
}
