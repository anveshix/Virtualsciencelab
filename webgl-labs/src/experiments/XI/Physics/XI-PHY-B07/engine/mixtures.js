/** A hot block moved into water in a calorimeter. Pure. Masses in grams, temperatures in °C, heat capacities J/K. */
export const ROOM = 25;
export const SOLIDS = { copper: { label: 'Copper', c: 385 }, aluminium: { label: 'Aluminium', c: 900 }, brass: { label: 'Brass', c: 380 }, lead: { label: 'Lead', c: 128 } };
export const CALS = { copper: { label: 'Copper, 85.0 g', c: 385, mass: 85 }, aluminium: { label: 'Aluminium, 45.0 g', c: 900, mass: 45 } };
export const TRANSFER_S = { quick: 3, slow: 20 };
const AIR_TAU = 300; const LOSS = 0.25;                                                           // s, W/K from the insulated calorimeter

export const drawHidden = (rnd) => ({ mass: 1 + (rnd() - 0.5) * 0.002 });
export const freshBench = () => ({
  solid: 'copper', cal: 'copper', solidMass: 100, waterMass: 150, heater: 95, waterStart: ROOM, transfer: 'quick', stirred: true, useWE: true,
  ts: ROOM, th: ROOM, tw: ROOM, twr: ROOM, moved: 0, mixing: 0, theta1: null, theta2: null, thetaF: null, peak: null,
});
export const capacities = (s) => ({ Cs: (s.solidMass / 1000) * SOLIDS[s.solid].c, Cw: (s.waterMass / 1000) * 4186, Cc: (CALS[s.cal].mass / 1000) * CALS[s.cal].c });
/** The temperature a lossless, instant transfer would give. */
export const idealMix = (s, tsFrom = s.heater, t1 = s.waterStart) => { const { Cs, Cw, Cc } = capacities(s); return (Cs * tsFrom + (Cw + Cc) * t1) / (Cs + Cw + Cc); };

const lag = (r, seen, dt, tau) => r + (seen - r) * (1 - Math.exp(-dt / tau));

export function advance(s, dt) {
  const { Cs, Cw, Cc } = capacities(s); const C = Cw + Cc; const p = {};
  let { ts, tw } = s;
  if (s.block === 'heating') ts += (s.heater - ts) * (1 - Math.exp(-dt / 90));
  if (s.block === 'cold' || s.block === 'heating') tw = s.waterStart;                                 // topped up to the chosen temperature until the block goes in
  let event = null;
  if (s.block === 'moving') { ts -= ((ts - ROOM) / AIR_TAU) * dt; p.moved = s.moved + dt; if (p.moved >= TRANSFER_S[s.transfer] - 1e-9) event = 'IN'; tw = s.waterStart; }
  if (s.block === 'mixing') {
    const H = (Cs * C) / (Cs + C) / (s.stirred ? 12 : 45); const q = H * (ts - tw) * dt;
    ts -= q / Cs; tw += (q - LOSS * (tw - ROOM) * dt) / C; p.mixing = s.mixing + dt;
  }
  p.ts = ts; p.tw = tw; /* The heater's thermometer stays in the steam once the block has left. */
  p.th = lag(s.th, s.block === 'heating' ? ts : s.block === 'cold' ? ROOM : s.heater, dt, 4);
  p.twr = lag(s.twr, s.stirred || s.block !== 'mixing' ? tw : tw - (tw - s.waterStart) * 0.25, dt, 4);
  if (s.block === 'mixing') p.peak = Math.max(s.peak ?? p.twr, p.twr);
  return { patch: p, event };
}

export function analyse(rows) {
  if (!rows.length) return { n: 0, mean: NaN, flags: [], series: [] };
  const solid = rows.at(-1).key; const mine = rows.filter((r) => r.key === solid);
  const mean = mine.reduce((a, r) => a + r.s, 0) / mine.length;
  const flags = [];
  if (rows.some((r) => r.truth.slow)) flags.push('A slow transfer let the block cool in the air: the specific heat comes out low.');
  if (rows.some((r) => r.truth.early)) flags.push('A highest temperature was noted while the mixture was still warming.');
  if (rows.some((r) => r.truth.late)) flags.push('A highest temperature was noted long after the peak, as the calorimeter leaked heat.');
  if (rows.some((r) => r.truth.unsteady)) flags.push('A block was moved before the heater thermometer was steady, so it was colder than you wrote down.');
  if (rows.some((r) => !r.truth.we)) flags.push("The calorimeter's own heat was left out: include its water equivalent.");
  if (rows.some((r) => r.truth.warmStart)) flags.push('Water far from room temperature exchanges heat with the room all through: start close to it.');
  if (rows.some((r) => r.truth.unstirred)) flags.push('The mixture was not stirred: the thermometer lagged behind it.');
  return { n: rows.length, mean, solid: SOLIDS[solid].label, flags, series: [{ name: 'specific heat, J/kg/K', points: mine.map((r, i) => [i + 1, r.s]) }] };
}
