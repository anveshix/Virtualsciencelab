/** The block, the plank and the pan. Pure: a state goes in, a state comes out. */
export const CFG = {
  code: 'XI-PHY-A09', g: 9.81, travel: 0.4, eta: 0.985, slab: 0.1, weights: [50, 20, 10, 5, 2, 1, 0.5],
  camera: { position: [0.2, 2.35, 3.55], fov: 38, target: [0.02, 0.62, 0], min: 1, max: 7 },
};
const DEG = Math.PI / 180;

export const drawHidden = (rnd) => ({
  M: 0.2 + (rnd() - 0.5) * 0.012, pan: 0.02 + (rnd() - 0.5) * 0.004,
  mu: 0.405 + rnd() * 0.03, stick: 1.09 + rnd() * 0.04, narrow: 1 + (rnd() - 0.5) * 0.012,
  tilt: (rnd() < 0.5 ? -1 : 1) * (0.35 + rnd() * 0.5) * DEG, phase: rnd() * 2 * Math.PI,
});

export const freshBench = () => ({ pan: [], loads: 0, face: 'broad', screw: 0, pulleyH: 1.5, x: 0, v: 0, a: 0, tapT: 0, jerk: 0, jerkT: 0, wiped: false, weighed: null, lastSlide: null });

export const panGrams = (s) => s.pan.reduce((p, w) => p + w, 0);
export const panKg = (s) => s.hidden.pan + panGrams(s) / 1000;
export const blockKg = (s) => s.hidden.M + s.loads * CFG.slab;
export const tiltOf = (s) => s.hidden.tilt + s.screw * DEG;                          // + slopes down towards the pulley
export const threadAngle = (s) => Math.atan2(s.pulleyH / 100, 0.45 - s.x);            // + rises to the pulley
export const muAt = (s) => {
  const h = s.hidden; const face = s.face === 'narrow' ? h.narrow : 1;
  const patch = 1 + 0.012 * Math.sin(23 * s.x + h.phase) + 0.008 * Math.sin(61 * s.x + 2 * h.phase);
  const dirt = s.wiped ? 1 : 1.05 + 0.04 * Math.sin(37 * s.x + h.phase);
  return h.mu * face * patch * dirt;
};

/** The forces on the block, and what they would give it. */
export function forces(s) {
  const th = tiltOf(s); const ph = threadAngle(s); const m = blockKg(s); const p = panKg(s);
  const T = p * CFG.g * CFG.eta * (1 + (s.jerkT > 0 ? s.jerk : 0));
  const N = m * CFG.g * Math.cos(th) - T * Math.sin(ph);
  const D = T * Math.cos(ph) + m * CFG.g * Math.sin(th);
  return { T, N, D, m, p, ph, th, mu: muAt(s) };
}

/** One time step. Returns the patch, and the event for the motion machine, if any. */
export function advance(s, dt) {
  const out = { tapT: Math.max(0, s.tapT - dt), jerkT: Math.max(0, s.jerkT - dt) };
  if (s.motion === 'blocked') return { patch: out };
  const f = forces(s);
  if (s.v <= 0) {
    const limit = (s.tapT > 0 ? f.mu * 1.004 : f.mu * s.hidden.stick) * f.N;
    if (f.D > limit) return { patch: { ...out, v: 1e-4, a: 0 }, event: 'BREAK' };
    return { patch: { ...out, v: 0, a: 0 } };
  }
  const a = (f.p * CFG.g * CFG.eta * Math.cos(f.ph) + f.m * CFG.g * Math.sin(f.th) - f.mu * f.N) / (f.m + f.p * CFG.eta * Math.cos(f.ph));
  let v = s.v + a * dt; let x = s.x + ((s.v + Math.max(v, 0)) / 2) * dt;
  if (v <= 0) return { patch: { ...out, v: 0, a: 0, x }, event: 'SETTLE' };
  if (x >= CFG.travel) return { patch: { ...out, x: CFG.travel, v: 0, a: 0, lastSlide: slideKind(a) }, event: 'HIT' };
  return { patch: { ...out, x, v, a, lastSlide: slideKind(a) } };
}

/** What the eye makes of a sliding block. */
export const slideKind = (a) => (a > 0.06 ? 'running' : a < -0.03 ? 'slowing' : 'steady');
export const motionNow = (s) => (s.motion === 'sliding' ? slideKind(s.a) : s.lastSlide ?? 'rest');

export const bubbleDiv = (s) => tiltOf(s) / (0.1 * DEG);                              // divisions towards the pulley end being low

export function readRow(s) {
  if (s.motion === 'rest' && !s.pan.length && !s.lastSlide) return { refuse: ['nothing', 'Nothing is pulling the block', 'Put weights in the pan first.'] };
  const w = s.weighed; const M = w ? w.block : 200; const pan = w ? w.pan : 20;
  const totalG = M + s.loads * 100; const panG = pan + panGrams(s);
  const R = (totalG / 1000) * CFG.g; const F = (panG / 1000) * CFG.g;
  return {
    row: {
      n: s.rows.length + 1, loadG: s.loads * 100, totalG: +totalG.toFixed(1), R: +R.toFixed(3), panG: +panG.toFixed(1), F: +F.toFixed(3), ratio: +(F / R).toFixed(3), face: s.face, motion: motionNow(s),
      truth: { weighed: !!w, wiped: s.wiped, tilt: Math.abs(tiltOf(s)) / DEG, thread: Math.abs(threadAngle(s)) / DEG, x: s.x },
    },
  };
}

export function analyse(rows) {
  const used = rows.filter((r) => r.motion !== 'rest');
  const sRF = used.reduce((p, r) => p + r.R * r.F, 0); const sRR = used.reduce((p, r) => p + r.R * r.R, 0);
  const mu = used.length ? sRF / sRR : NaN;
  const loads = new Set(used.map((r) => r.loadG)).size;
  const pairs = [...new Set(used.filter((r) => r.face === 'narrow').map((r) => r.loadG))].map((l) => {
    const mean = (face) => { const k = used.filter((r) => r.loadG === l && r.face === face); return k.length ? k.reduce((p, r) => p + r.F, 0) / k.length : NaN; };
    return { load: l, broad: mean('broad'), narrow: mean('narrow') };
  }).filter((p) => Number.isFinite(p.broad));
  const flags = [];
  const rest = rows.filter((r) => r.motion === 'rest');
  if (rest.length) flags.push(`Row ${rest.map((r) => r.n).join(', ')}: the block did not move — that weight is below the limiting friction, so the line does not use it.`);
  const run = used.filter((r) => r.motion === 'running');
  if (run.length) flags.push(`Row ${run.map((r) => r.n).join(', ')}: the block was speeding up — the pan was heavier than it needed to be, so F is too big.`);
  if (used.length && loads < 5) flags.push(`Only ${loads} different load${loads === 1 ? '' : 's'}: the sheet asks for at least five, spread widely.`);
  if (used.some((r) => !r.truth.weighed)) flags.push('The block and pan were not weighed: 200 g and 20 g were taken for granted.');
  if (used.some((r) => !r.truth.wiped)) flags.push('The plank was not wiped: dust and grease change the friction from place to place.');
  if (used.some((r) => r.truth.tilt > 0.2)) flags.push('The plank was not level: part of the block’s weight was pushing or holding it, and the normal reaction was not exactly the weight.');
  if (used.some((r) => r.truth.thread > 1.5)) flags.push('The thread was not horizontal: part of the pull lifted the block, so R was less than its weight.');
  if (used.length >= 5 && !pairs.length) flags.push('Turn the block on to its narrow face and repeat at a load you have used: does the friction depend on the area?');
  const lambda = Math.atan(mu) / DEG;
  const Rmax = Math.max(...used.map((r) => r.R), 0);
  const series = used.length ? [{ name: 'F against R', points: used.map((r) => [r.R, r.F]), line: Number.isFinite(mu) ? [[0, 0], [Rmax, mu * Rmax]] : undefined }] : [];
  let intercept = NaN;
  if (used.length >= 3 && loads >= 2) {
    const n = used.length; const sx = used.reduce((p, r) => p + r.R, 0); const sy = used.reduce((p, r) => p + r.F, 0);
    const k = (n * sRF - sx * sy) / (n * sRR - sx * sx); intercept = (sy - k * sx) / n;
  }
  if (Math.abs(intercept) > 0.08) flags.push(`A free line would cut the F axis at ${intercept.toFixed(2)} N: friction should vanish with the load, so look for a systematic error.`);
  return { n: used.length, mu, lambda, loads, pairs, intercept, flags, series };
}
