/** A sphere falling through a viscous liquid in a tube. Pure. SI units; the marks and distances are cm at the interface. */
export const G = 9.81;
export const JAR_DEPTH = 0.95;                                                                  // m of liquid
export const TUBES = { wide: 0.06, narrow: 0.015 };                                             // inner radius, m
export const LIQUIDS = {
  castorOil: { label: 'Castor oil', eta20: 0.985, k: 0.0781, rho20: 961, colour: '#d9a441', opacity: 0.42 },
  glycerine: { label: 'Glycerine', eta20: 1.41, k: 0.083, rho20: 1261, colour: '#bae6fd', opacity: 0.2 },
  engineOil: { label: 'Engine oil', eta20: 0.3, k: 0.068, rho20: 885, colour: '#8a4b06', opacity: 0.62 },
};
export const BALLS = {
  steel2: { label: 'Steel 2 mm', d: 2e-3, rho: 7800 }, steel3: { label: 'Steel 3 mm', d: 3e-3, rho: 7800 }, steel4: { label: 'Steel 4 mm', d: 4e-3, rho: 7800 },
  steel6: { label: 'Steel 6 mm', d: 6e-3, rho: 7800 }, glass4: { label: 'Glass 4 mm', d: 4e-3, rho: 2500 }, nylon3: { label: 'Nylon 3 mm', d: 3e-3, rho: 1140 },
};
export const etaOf = (liquid, t) => LIQUIDS[liquid].eta20 * Math.exp(-LIQUIDS[liquid].k * (t - 20));
export const rhoOf = (liquid, t) => LIQUIDS[liquid].rho20 - 0.65 * (t - 20);
/** Ladenburg's wall factor on the axis; released beside the wall, Faxén's plane-wall drag for a sphere three radii out is added on top. */
export const wallFactor = (r, R, release = 'axis') => (1 + 2.4 * (r / R)) / (release === 'axis' ? 1 : 1 - (9 / 16) / 3);
/** Drag over Stokes' value (1 + 0.15 Re^0.687), good to a Reynolds number of several hundred. */
export const inertia = (re) => 1 + 0.15 * re ** 0.687;

/** What a fall needs to know about this sphere in this liquid. */
export function fluidFor(s) {
  const ball = BALLS[s.ball]; const r = s.dTrue / 2; const R = TUBES[s.tube];
  const eta = etaOf(s.liquid, s.temp); const rho = rhoOf(s.liquid, s.temp); const vol = (4 / 3) * Math.PI * r ** 3; const bubble = s.bubble;
  const weight = (ball.rho - rho * (1 + bubble)) * vol * G;                                         // net downward force, bubble buoyancy included
  const rDrag = r * (1 + bubble / 3); const F = wallFactor(rDrag, R, s.release);
  const re = (v) => (2 * rDrag * Math.abs(v) * rho) / eta;
  return { ball, r, R, eta, rho, vol, weight, mass: (ball.rho + 0.5 * rho) * vol, coeff: 6 * Math.PI * eta * rDrag * F, re, F };
}
export function terminalVelocity(s) {
  const f = fluidFor(s); if (f.weight <= 0) return 0;
  let v = f.weight / f.coeff;
  for (let i = 0; i < 60; i += 1) v = 0.5 * v + 0.5 * (f.weight / (f.coeff * inertia(f.re(v))));
  return v;
}

/** One step of the fall: exact relaxation towards the local terminal speed, so it is stable however small the time constant. */
export function advance(s, dt) {
  const p = {};
  if (s.watch === 'running') p.elapsed = s.elapsed + dt;
  if (s.drop !== 'falling') return { patch: p, event: null };
  const f = fluidFor(s);
  const k = f.coeff * inertia(f.re(s.v)); const vt = f.weight / k; const tau = f.mass / k; const e = Math.exp(-dt / tau);
  const y = s.y + vt * dt + (s.v - vt) * tau * (1 - e); const v = vt + (s.v - vt) * e;
  if (y >= JAR_DEPTH) return { patch: { ...p, y: JAR_DEPTH, v: 0 }, event: 'LAND' };
  return { patch: { ...p, y: Math.max(0, y), v }, event: null };
}

export const upperDepth = (s) => s.upper / 100;
export const lowerDepth = (s) => (s.upper + s.fall) / 100;

export const drawHidden = (rnd) => ({ dScale: Object.fromEntries(Object.keys(BALLS).map((k) => [k, 0.992 + rnd() * 0.016])), zeroError: (Math.floor(rnd() * 5) - 2) * 0.01 });
export const freshBench = () => ({
  liquid: 'castorOil', ball: 'steel3', tube: 'wide', upper: 15, fall: 40, temp: 20, release: 'axis', prep: 'wet',
  y: 0, v: 0, elapsed: 0, bubble: 0, startAt: null, stopAt: null, gauge: null, dTrue: 3e-3, released: false,
});

export function readRow(s) {
  if (s.watch !== 'stopped' || s.elapsed <= 0) return { refuse: ['untimed', 'Time the sphere first', 'Start the watch as it passes the upper band and stop it at the lower one.'] };
  if (!s.released) return { refuse: ['nodrop', 'Release a sphere first', ''] };
  const time = Math.round(s.elapsed * 10) / 10; if (time <= 0) return { refuse: ['zero', 'The watch shows nothing', ''] };
  const ball = BALLS[s.ball]; const dRead = s.gauge === null ? ball.d * 1000 : s.gauge; const r = dRead / 2000; const R = TUBES[s.tube];
  const rho = rhoOf(s.liquid, s.temp); const v = s.fall / 100 / time; const F = wallFactor(r, R); const vInf = v * F;
  const eta = (2 * r * r * G * (ball.rho - rho)) / (9 * v * F);
  const f = fluidFor(s); const vt = terminalVelocity(s);
  return {
    row: {
      n: s.rows.length + 1, ball: ball.label, rKey: s.ball, liquid: s.liquid, liquidLabel: LIQUIDS[s.liquid].label, tube: s.tube, temp: s.temp,
      radius: +(r * 1000).toFixed(3), r2: +((r * 1000) ** 2).toFixed(4), distance: s.fall, time, v: +(v * 100).toFixed(3), vInf: +(vInf * 100).toFixed(3), eta: +eta.toFixed(3),
      truth: {
        start: s.startAt === null ? Infinity : Math.abs(s.startAt.y - upperDepth(s)), stop: s.stopAt === null ? Infinity : Math.abs(s.stopAt.y - lowerDepth(s)),
        settling: s.startAt !== null && Math.abs(s.startAt.v - vt) / vt > 0.01, re: f.re(vt), bubble: s.bubble > 0, wall: s.release === 'wall', gauged: s.gauge !== null,
      },
    },
  };
}

export function analyse(rows) {
  if (!rows.length) return { n: 0, eta: NaN, slopeEta: NaN, flags: [], series: [] };
  const last = rows.at(-1); const same = rows.filter((x) => x.liquid === last.liquid && x.tube === last.tube && x.temp === last.temp);
  const eta = same.reduce((a, x) => a + x.eta, 0) / same.length;
  const steel = same.filter((x) => x.rKey.startsWith('steel'));
  const sizes = new Set(steel.map((x) => x.rKey)).size;
  const slope = steel.length ? steel.reduce((a, x) => a + x.r2 * x.vInf, 0) / steel.reduce((a, x) => a + x.r2 * x.r2, 0) : NaN;   // cm/s per mm²
  const slopeEta = sizes >= 2 ? (2 * G * (7800 - rhoOf(last.liquid, last.temp))) / (9 * slope * 1e4) : NaN;
  const xmax = steel.length ? Math.max(...steel.map((x) => x.r2)) : 0;
  const flags = [];
  if (same.length < rows.length) flags.push('Rows with a different liquid, tube or temperature are left out of the mean and the graph.');
  if (same.length < 3) flags.push('Time at least three spheres of different sizes in the same liquid.');
  else if (sizes < 2) flags.push('Use more than one size of steel sphere: the slope of v against r² needs it.');
  if (same.some((x) => x.truth.start > 0.01 || x.truth.stop > 0.01)) flags.push('The watch was started or stopped away from the band in at least one run.');
  if (same.some((x) => x.truth.settling)) flags.push('A sphere had not reached terminal velocity at the upper band: put the upper band lower.');
  if (same.some((x) => x.truth.re > 0.3)) flags.push("A sphere fell too fast for Stokes' law (Reynolds number above 0.3), so its viscosity comes out high: use a smaller sphere or a thicker liquid.");
  if (same.some((x) => x.truth.bubble)) flags.push('A dry sphere carried an air bubble down: wet it in the liquid first.');
  if (same.some((x) => x.truth.wall)) flags.push('A sphere was released beside the wall, where the drag is larger than the correction allows.');
  if (same.some((x) => x.tube === 'narrow')) flags.push('In the narrow tube the wall correction is large and uncertain.');
  if (same.some((x) => !x.truth.gauged)) flags.push('A diameter was taken from the label, not measured with the screw gauge.');
  const series = steel.length ? [{ name: 'corrected v against r² (steel)', points: steel.map((x) => [x.r2, x.vInf]), line: [[0, 0], [xmax, slope * xmax]] }] : [];
  return { n: rows.length, eta, slopeEta, sizes, flags, series };
}
