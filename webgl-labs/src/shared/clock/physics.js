/**
 * Two clock reactions. Pure. Volumes mL, concentrations mol/L, temperatures °C, times s.
 *
 * thio    Na₂S₂O₃ + 2HCl → S↓ …   first order in thiosulphate (acid in excess): the cross under the flask vanishes when sulphur × depth reaches a fixed load.
 * iodine  H₂O₂ + 2I⁻ + 2H⁺ → I₂ …  first order in each: the little thiosulphate in the flask eats the iodine as fast as it forms, until there is none left.
 */
export const ROOM = 25;
const R = 8.314;
export const arrhenius = (k25, Ea, T) => k25 * Math.exp((-Ea / R) * (1 / (T + 273.15) - 1 / 298.15));
export const THIO = { stock: 0.15, k25: 7.0e-4, Ea: 48000, load: 0.004, standardMl: 55 };
export const IODINE = { ki: 0.1, h2o2: 0.2, thio: 0.005, thioMl: 5, starchMl: 5, k25: 0.0115, Ea: 42000, see: 3e-6, staleSee: 6e-5 };
export const CROSS = { bold: 1, faint: 0.35 };                      // the contrast a clean cross starts with
export const VANISHED = 0.02;

export const totalMl = (s) => (s.kind === 'thio' ? s.thio + s.water + s.acid : s.ki + s.water + s.h2o2 + IODINE.thioMl + IODINE.starchMl);
export const concentration = (s) => (s.kind === 'thio' ? (THIO.stock * s.thio) / totalMl(s) : (IODINE.ki * s.ki) / totalMl(s));
export const peroxide = (s) => (IODINE.h2o2 * s.h2o2) / totalMl(s);
export const clockThio = (s) => (IODINE.thio * IODINE.thioMl) / totalMl(s);

/** What the reaction makes per second: sulphur (thio) or iodine (iodine), mol/L/s. */
export const rate = (s) => (s.kind === 'thio' ? arrhenius(THIO.k25, THIO.Ea, s.T) * concentration(s) : arrhenius(IODINE.k25, IODINE.Ea, s.T) * concentration(s) * peroxide(s));
/** How much of the cross can still be seen, 0–1. */
export const visibility = (s) => CROSS[s.cross] * Math.exp((-4 * s.product * (totalMl(s) / THIO.standardMl)) / THIO.load - 4 * s.residue * 0.25);
/** How blue the flask is, 0–1: nothing until the thiosulphate is used up, then all at once. */
export function blueness(s) {
  const need = (clockThio(s) / 2) * (1 - 0.2 * s.residue);
  const free = s.product - need;
  if (free <= 0) return 0;
  return (s.starch === 'stale' ? 0.55 : 1) * (1 - Math.exp(-free / (s.starch === 'stale' ? IODINE.staleSee : IODINE.see)));
}
export const done = (s) => (s.kind === 'thio' ? visibility(s) <= VANISHED : blueness(s) >= (s.starch === 'stale' ? 0.3 : 0.6));

export function advance(s, dt) {
  const k = (tau) => 1 - Math.exp(-dt / tau);
  const running = s.flask === 'running';
  /* Before a run the solutions stand in the bath; during it the flask is on the bench and drifts towards the room. */
  const T = s.T + ((running ? ROOM : s.target) - s.T) * k(running ? 900 : 45);
  const th = s.th + (T - s.th) * k(3);
  if (!running) return { T, th };
  const product = s.product + rate({ ...s, T }) * dt; const elapsed = s.elapsed + dt;
  const vanishedAt = s.vanishedAt ?? (done({ ...s, product }) ? elapsed : null);
  return { T, th, product, elapsed, vanishedAt };
}

const linear = (pts) => {
  const n = pts.length; const mx = pts.reduce((a, p) => a + p[0], 0) / n; const my = pts.reduce((a, p) => a + p[1], 0) / n;
  const sxx = pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0); const slope = sxx ? pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / sxx : NaN;
  return { slope, intercept: my - slope * mx };
};
/** The largest set of rows that hold one thing still while another takes the most different values. */
function study(rows, same, varies) {
  let best = { rows: [], k: 0 };
  for (const c of rows) {
    const set = rows.filter((r) => same(r, c)); const k = new Set(set.map(varies)).size;
    if (k > best.k || (k === best.k && set.length > best.rows.length)) best = { rows: set, k };
  }
  return best;
}

const FAULTS = {
  residue: 'A run was started in an unwashed flask: what was left in it shortened the time.',
  early: 'The watch was stopped before the change was complete.',
  late: 'The watch was stopped long after the change was complete: press it the moment it happens.',
  fast: 'A run was timed with the bench running ×16: your reaction time counted sixteen times.',
  drift: 'The mixture’s temperature moved by more than 2 °C during a run: the rate was not steady.',
  short: 'A run shorter than ten seconds is mostly your own reaction time: dilute or cool it.',
  stale: 'Stale starch gives a weak, late colour.',
  faint: 'The cross was faint in some runs and bold in others: use the same cross every time.',
};

export function analyse(rows, kind) {
  const empty = { n: 0, order: NaN, slope: NaN, Ea: NaN, flags: [], series: [], arrSeries: [] };
  if (!rows.length) return empty;
  const atT = study(rows, (r, c) => Math.abs(r.tempC - c.tempC) <= 1.5, (r) => r.conc.toFixed(4));
  const atC = study(rows, (r, c) => Math.abs(r.conc - c.conc) <= 0.02 * c.conc && (r.peroxide === undefined || Math.abs(r.peroxide - c.peroxide) <= 0.02 * c.peroxide), (r) => Math.round(r.tempC / 2));
  const out = { ...empty, n: rows.length };
  if (atT.k >= 3) {
    const pts = atT.rows.map((r) => [r.conc, 1 / r.time]);
    out.slope = pts.reduce((a, [c, v]) => a + c * v, 0) / pts.reduce((a, [c]) => a + c * c, 0);
    out.order = linear(atT.rows.map((r) => [Math.log(r.conc), Math.log(1 / r.time)])).slope;
    const top = Math.max(...pts.map((p) => p[0]));
    out.series = [{ name: '1/t against concentration', points: pts, line: [[0, 0], [top, out.slope * top]] }];
  } else out.series = [{ name: '1/t against concentration', points: rows.map((r) => [r.conc, 1 / r.time]) }];
  if (atC.k >= 3) {
    const pts = atC.rows.map((r) => [1000 / (r.tempC + 273.15), Math.log(1 / r.time)]);
    const fit = linear(pts); out.Ea = (-fit.slope * R) / 1;                                   // slope per 1000/T, so this is already kJ/mol
    const xs = pts.map((p) => p[0]); const a = Math.min(...xs); const b = Math.max(...xs);
    out.arrSeries = [{ name: 'ln(1/t) against 1000/T', points: pts, line: [[a, fit.slope * a + fit.intercept], [b, fit.slope * b + fit.intercept]] }];
  }
  const flags = Object.entries(FAULTS).filter(([k]) => k !== 'faint' && rows.some((r) => r.truth[k])).map(([, text]) => text);
  if (rows.some((r) => r.truth.faint) && rows.some((r) => !r.truth.faint)) flags.push(FAULTS.faint);
  if (kind === 'thio' && new Set(atT.rows.map((r) => r.totalMl)).size > 1) flags.push('The total volume changed between runs, so the depth above the cross changed too: make every run up to the same volume with water.');
  if (kind === 'iodine' && atT.k >= 2 && new Set(atT.rows.map((r) => r.peroxide.toFixed(4))).size > 1) flags.push('The peroxide concentration changed along with the iodide: keep the total volume constant with water.');
  if (atT.k < 3 && atC.k < 3) flags.push('For the order, time three or more concentrations at one temperature; for the activation energy, one mixture at three or more temperatures.');
  out.flags = flags;
  return out;
}
