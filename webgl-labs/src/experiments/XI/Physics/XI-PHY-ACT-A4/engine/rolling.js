/** The roller, the plane and the pan. Pure. */
import { dragStep, slideKind } from '../../../../../shared/station/drag.js';

export const CFG = {
  code: 'XI-PHY-ACT-A4', g: 9.81, travel: 0.4, slab: 0.1, weights: [50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1],
  camera: { position: [0.2, 2.35, 3.55], fov: 38, target: [0.02, 0.62, 0], min: 1, max: 7 },
};
export const SURFACES = {
  glass: { label: 'glass sheet', roll: 0.0022, slide: 0.2, colour: '#9ecbe0' },
  wood: { label: 'polished wood', roll: 0.0048, slide: 0.35, colour: '#8a6238' },
  mat: { label: 'rubber mat', roll: 0.014, slide: 0.7, colour: '#3c3f46' },
};
const DEG = Math.PI / 180;

export const drawHidden = (rnd) => ({
  M: 0.3 + (rnd() - 0.5) * 0.02, pan: 0.0004 + (rnd() - 0.5) * 0.0001,               // a paper pan of a few hundred milligrams
  k: Object.fromEntries(Object.keys(SURFACES).map((s) => [s, 0.95 + rnd() * 0.1])),
  drag: (0.00005 + rnd() * 0.00005) * CFG.g,                                      // the pulley's drag, N (0.05 – 0.1 gwt)
  tilt: (rnd() < 0.5 ? -1 : 1) * (0.06 + rnd() * 0.12) * DEG, phase: rnd() * 6.28,
});
export const freshBench = () => ({ surface: 'wood', mode: 'rolls', loads: 0, pan: [], screw: 0, pulleyH: 0.6, x: 0, v: 0, a: 0, tapT: 0, jerk: 0, jerkT: 0, weighed: null, lastSlide: null });

export const panGrams = (s) => +s.pan.reduce((p, w) => p + w, 0).toFixed(2);
export const panKg = (s) => s.hidden.pan + panGrams(s) / 1000;
export const bodyKg = (s) => s.hidden.M + s.loads * CFG.slab;
export const tiltOf = (s) => s.hidden.tilt + s.screw * DEG;
export const threadAngle = (s) => Math.atan2(s.pulleyH / 100, 0.45 - s.x);
export const coefficient = (s, x = s.x) => {
  const surf = SURFACES[s.surface]; const patch = 1 + 0.02 * Math.sin(19 * x + s.hidden.phase);
  return (s.mode === 'rolls' ? surf.roll : surf.slide) * s.hidden.k[s.surface] * patch;
};

export function advance(s, dt) {
  const out = { tapT: Math.max(0, s.tapT - dt), jerkT: Math.max(0, s.jerkT - dt) };
  if (s.motion === 'stopped') return { patch: out };
  const mu = coefficient(s);
  const r = dragStep({ m: bodyKg(s), p: panKg(s), slope: tiltOf(s), phi: threadAngle(s), muK: mu, muS: mu * (s.mode === 'rolls' ? 1.35 : 1.12), x: s.x, v: s.v, dt, hi: CFG.travel, jerk: s.jerkT > 0 ? s.jerk : 0, g: CFG.g, resist: s.hidden.drag, shaken: s.tapT > 0 });
  const slid = s.v !== 0 && r.event !== 'BREAK' ? { lastSlide: slideKind(r.a, s.v) } : {};
  return { patch: { ...out, x: r.x, v: r.v, a: r.v === 0 ? 0 : r.a, ...slid }, event: r.event };
}
export const motionNow = (s) => (s.motion === 'sliding' ? slideKind(s.a, s.v) : s.lastSlide ?? 'rest');

export function readRow(s) {
  if (s.motion === 'rest' && !s.pan.length && !s.lastSlide) return { refuse: ['nothing', 'Nothing is pulling the roller', 'Put weights in the pan first.'] };
  const w = s.weighed; const M = w ? w.roller : 300; const pan = w ? w.pan : 0.5;
  const totalG = M + s.loads * 100; const panG = pan + panGrams(s);
  const R = (totalG / 1000) * CFG.g; const F = (panG / 1000) * CFG.g;
  return {
    row: {
      n: s.rows.length + 1, surface: s.surface, mode: s.mode === 'rolls' ? 'rolling' : 'sliding', loadG: s.loads * 100, totalG: +totalG.toFixed(1), R: +R.toFixed(3), panG: +panG.toFixed(2), F: +F.toFixed(4), ratio: +(F / R).toFixed(4), motion: motionNow(s),
      truth: { weighed: !!w, tilt: Math.abs(tiltOf(s)) / DEG, thread: Math.abs(threadAngle(s)) / DEG },
    },
  };
}

export function analyse(rows) {
  const used = rows.filter((r) => r.motion !== 'rest');
  const keys = [...new Set(used.map((r) => `${r.surface}|${r.mode}`))];
  const groups = keys.map((k) => {
    const [surface, mode] = k.split('|'); const g = used.filter((r) => r.surface === surface && r.mode === mode);
    const mu = g.reduce((p, r) => p + r.R * r.F, 0) / g.reduce((p, r) => p + r.R * r.R, 0);
    return { surface, mode, n: g.length, loads: new Set(g.map((r) => r.loadG)).size, mu };
  });
  const ratios = groups.filter((g) => g.mode === 'rolling').map((g) => ({ surface: g.surface, ratio: (groups.find((h) => h.surface === g.surface && h.mode === 'sliding')?.mu ?? NaN) / g.mu })).filter((r) => Number.isFinite(r.ratio));
  const flags = [];
  const rest = rows.filter((r) => r.motion === 'rest');
  if (rest.length) flags.push(`Row ${rest.map((r) => r.n).join(', ')}: it did not move — below the limiting friction, so not used.`);
  const run = used.filter((r) => r.motion === 'running');
  if (run.length) flags.push(`Row ${run.map((r) => r.n).join(', ')}: speeding up — more weight than needed, so F is too big.`);
  if (groups.some((g) => g.loads < 3)) flags.push('Each coefficient should rest on at least three different loads.');
  if (used.some((r) => !r.truth.weighed)) flags.push('Roller and pan were not weighed: 300 g and 0.5 g were taken for granted.');
  if (used.some((r) => r.truth.tilt > 0.03)) flags.push('The plane was not level enough: at these tiny forces even a tenth of a degree is half a gram-weight.');
  if (used.some((r) => r.truth.thread > 1.5)) flags.push('The thread was not parallel to the plane.');
  if (used.length >= 4 && !ratios.length) flags.push('Lock the roller so that it slides and measure again: how much bigger is sliding friction?');
  const series = groups.map((g) => { const pts = used.filter((r) => r.surface === g.surface && r.mode === g.mode).map((r) => [r.R, r.F]); const R = Math.max(...pts.map((p) => p[0])); return { name: `${g.mode}, ${SURFACES[g.surface].label}`, points: pts, line: [[0, 0], [R, g.mu * R]] }; });
  return { n: used.length, groups, ratios, flags, series };
}
