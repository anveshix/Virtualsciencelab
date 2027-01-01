/** Oil and water shaken with an emulsifier, then stood. Pure. Times s, oil layer mm. */
export const OILS = { mustard: { label: 'Mustard oil', t0: 65, colour: '#d4a017' }, coconut: { label: 'Coconut oil', t0: 58, colour: '#e8e3b0' }, olive: { label: 'Olive oil', t0: 72, colour: '#a3a83c' }, castor: { label: 'Castor oil', t0: 90, colour: '#e2cf78' } };
export const AGENTS = { none: { label: 'No emulsifier', max: 1, half: 1, type: 'neither' }, soap: { label: 'Soap solution', max: 22, half: 0.4, type: 'oil-in-water' }, detergent: { label: 'Detergent', max: 32, half: 0.3, type: 'oil-in-water' }, gum: { label: 'Gum acacia', max: 9, half: 0.8, type: 'oil-in-water' }, limewater: { label: 'Lime water', max: 14, half: 0.6, type: 'water-in-oil' } };
export const OIL_MM = 30; export const VISIBLE_MM = 0.3; export const LATE_MM = 2;

/** Coating of the droplets saturates with the amount of agent. */
export const ratioOf = (agent, pct) => (agent === 'none' || pct <= 0 ? 1 : 1 + ((AGENTS[agent].max - 1) * pct) / (pct + AGENTS[agent].half));
/** A longer shake gives smaller droplets, which rise more slowly (v ∝ r²). */
export const shakeFactor = (seconds) => (Math.min(seconds, 90) / 30) ** 0.7;
export const separationS = ({ oil, agent, pct, shake }) => OILS[oil].t0 * ratioOf(agent, pct) * shakeFactor(shake);
/** Oil on top after standing t seconds: nothing until the first droplets have crept up, then it builds. */
export const filmMm = (t, tSep) => (tSep <= 0 || t < tSep ? 0 : OIL_MM * (1 - Math.exp(-(t - tSep) / (2 * tSep))));
export const typeOf = (agent, pct) => (pct > 0 ? AGENTS[agent].type : 'neither');

export function analyse(rows) {
  if (!rows.length) return { n: 0, parts: [], flags: [], series: [] };
  const key = (r) => `${r.oilKey}/${r.shake}`;
  const controls = new Map();
  for (const r of rows) if (r.agentKey === 'none' || r.pct === 0) controls.set(key(r), [...(controls.get(key(r)) ?? []), r.timeS]);
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const parts = []; const flags = new Set();
  for (const r of rows.filter((x) => x.agentKey !== 'none' && x.pct > 0)) {
    const c = controls.get(key(r));
    if (c) parts.push({ label: `${r.agent} ${r.pct} %`, ratio: r.timeS / mean(c), n: r.n });
    else flags.add('Run the same oil with no emulsifier, shaken for the same time, to compare with.');
  }
  const oils = [...new Set(rows.map((r) => r.oilKey))];
  if (oils.some((o) => new Set(rows.filter((r) => r.oilKey === o).map((r) => r.shake)).size > 1)) flags.add('Tubes shaken for different times are not comparable: their droplets start at different sizes.');
  const has = (f) => rows.some((r) => r.truth[f]);
  if (has('early')) flags.add('The watch was stopped before any oil had shown.');
  if (has('late')) flags.add('The watch was stopped late: a thick layer had already formed.');
  if (has('wrongType')) flags.add('An emulsion type was called wrongly: it mixes freely with whichever liquid surrounds its droplets.');
  const series = [...new Set(rows.filter((r) => r.agentKey !== 'none').map((r) => r.agentKey))].map((a) => ({ name: AGENTS[a].label, points: rows.filter((r) => r.agentKey === a).map((r) => [r.pct, r.timeS]) }));
  return { n: rows.length, parts, flags: [...flags], series };
}
