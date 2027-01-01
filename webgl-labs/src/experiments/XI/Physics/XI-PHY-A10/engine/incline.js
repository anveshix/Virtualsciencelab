/** The roller on the tilting plank. Pure. x is along the plane, + towards the pulley at the top. */
import { dragForces, dragStep, slideKind } from '../../../../../shared/station/drag.js';
import { parallaxOf } from '../../../../../shared/station/createStation.js';

export const CFG = {
  code: 'XI-PHY-A10', g: 9.81, half: 0.22, eta: 0.992, weights: [100, 50, 20, 10, 5, 2, 1],
  camera: { position: [0.1, 1.85, 3.5], fov: 38, target: [0.05, 0.68, 0], min: 1, max: 7 },
};
const DEG = Math.PI / 180;

export const drawHidden = (rnd) => ({
  M: 0.25 + (rnd() - 0.5) * 0.014, pan: 0.015 + (rnd() - 0.5) * 0.003, mur: 0.008 + rnd() * 0.007,
  drag: ((0.5 + rnd() * 0.7) / 1000) * CFG.g,                                // the pulley's own friction, about a gram-weight
  zero: (rnd() < 0.5 ? -1 : 1) * (0.3 + rnd() * 0.4), tilt: (rnd() < 0.5 ? -1 : 1) * (0.4 + rnd() * 0.5),   // protractor zero and base tilt, degrees
});
export const freshBench = () => ({ pan: [], angle: 10, screw: 0, thread: 2, held: true, x: 0, v: 0, a: 0, tapT: 0, jerk: 0, jerkT: 0, weighed: null, lastRoll: null });

export const panGrams = (s) => s.pan.reduce((p, w) => p + w, 0);
export const panKg = (s) => s.hidden.pan + panGrams(s) / 1000;
/** The true inclination: the angle set, plus what the base is off level. */
export const trueAngle = (s) => s.angle + s.hidden.tilt + s.screw;
/** What the protractor (fixed to the base) shows: the angle of the plane to the base, with the protractor's zero error and the eye's parallax. */
export const shownAngle = (s) => s.angle + s.hidden.zero + parallaxOf(s.eye, 0.8);
const common = (s) => ({ m: s.hidden.M, p: panKg(s), slope: -trueAngle(s) * DEG, phi: s.thread * DEG, eta: CFG.eta, g: CFG.g });

export function advance(s, dt) {
  const out = { tapT: Math.max(0, s.tapT - dt), jerkT: Math.max(0, s.jerkT - dt) };
  if (s.held || s.motion === 'stopped') return { patch: out };
  const mu = s.hidden.mur * (s.tapT > 0 ? 0.35 : 1);
  const r = dragStep({ ...common(s), muK: mu, muS: mu * 1.25, resist: s.tapT > 0 ? s.hidden.drag * 0.3 : s.hidden.drag, x: s.x, v: s.v, dt, lo: -CFG.half, hi: CFG.half, jerk: s.jerkT > 0 ? s.jerk : 0 });
  const roll = s.v !== 0 && r.event !== 'BREAK' ? { lastRoll: s.v > 0 ? 'up' : 'down' } : {};
  return { patch: { ...out, x: r.x, v: r.v, a: r.v === 0 ? 0 : r.a, ...roll }, event: r.event };
}

/** 'rest', or 'up' / 'down' when it rolled (or is rolling) that way. */
export const motionNow = (s) => (s.held ? 'held' : s.motion === 'sliding' ? (s.v > 0 ? 'up' : 'down') : s.motion === 'stopped' ? s.lastRoll ?? 'rest' : 'rest');
export const forcesNow = (s) => dragForces(common(s));

export function readRow(s) {
  if (s.held) return { refuse: ['held', 'You are holding the roller', 'Let go and see whether it stays where it is.'] };
  const shown = Math.round(shownAngle(s) * 2) / 2;
  const w = s.weighed; const pan = w ? w.pan : 15; const panG = pan + panGrams(s);
  const state = motionNow(s);
  return {
    row: {
      n: s.rows.length + 1, angle: shown, sin: +Math.sin(shown * DEG).toFixed(4), panGwt: +panG.toFixed(1), force: +((panG / 1000) * CFG.g).toFixed(3), state: state === 'rest' ? 'at rest' : `rolled ${state}`,
      truth: { weighed: !!w, level: Math.abs(s.hidden.tilt + s.screw), thread: Math.abs(s.thread), eye: s.eye, moved: state !== 'rest', angle: trueAngle(s) },
    },
    note: state === 'rest' ? 'At rest can hide a range: find the least and greatest weights that keep it still.' : 'The roller was moving — that is not a balance.',
  };
}

export function analyse(rows) {
  const used = rows.filter((r) => !r.truth.moved);
  const pts = used.map((r) => [r.sin, r.panGwt]);
  const sxy = pts.reduce((p, [x, y]) => p + x * y, 0); const sxx = pts.reduce((p, [x]) => p + x * x, 0);
  const W = used.length && sxx > 0 ? sxy / sxx : NaN;
  const angles = [...new Set(used.map((r) => r.angle))];
  let intercept = NaN; let slopeFree = NaN; let r2 = NaN;
  if (used.length >= 3 && angles.length >= 2) {
    const n = pts.length; const sx = pts.reduce((p, [x]) => p + x, 0); const sy = pts.reduce((p, [, y]) => p + y, 0);
    slopeFree = (n * sxy - sx * sy) / (n * sxx - sx * sx); intercept = (sy - slopeFree * sx) / n;
    const mean = sy / n; const ss = pts.reduce((p, [, y]) => p + (y - mean) ** 2, 0); const res = pts.reduce((p, [x, y]) => p + (y - (slopeFree * x + intercept)) ** 2, 0);
    r2 = ss > 0 ? 1 - res / ss : NaN;
  }
  const flags = [];
  const moved = rows.filter((r) => r.truth.moved);
  if (moved.length) flags.push(`Row ${moved.map((r) => r.n).join(', ')}: the roller was rolling, so the forces did not balance — left out.`);
  if (used.length && angles.length < 5) flags.push(`Only ${angles.length} inclination${angles.length === 1 ? '' : 's'}: the sheet asks for at least five, up to about 60°.`);
  if (angles.length >= 2 && Math.max(...angles) - Math.min(...angles) < 30) flags.push('The angles are bunched: spread them over 30° or more to fix the slope.');
  if (used.length >= 4 && !angles.some((a) => used.filter((r) => r.angle === a).length >= 2)) flags.push('One weight per angle: friction lets the roller rest over a range of weights. Take the smallest and largest that hold it and let the fit average them.');
  if (used.some((r) => !r.truth.weighed)) flags.push('The pan was not weighed: 15 g was taken for granted.');
  if (used.some((r) => r.truth.level > 0.25)) flags.push('The base of the plane was not level: every angle read is off by the same amount.');
  if (used.some((r) => r.truth.thread > 1)) flags.push('The thread did not run parallel to the plane: only its component along the plane holds the roller.');
  if (used.some((r) => r.truth.eye !== 'centre')) flags.push('The protractor was read from one side: parallax shifts the angle.');
  const line = Number.isFinite(W) ? [[0, 0], [Math.max(...pts.map(([x]) => x), 0), W * Math.max(...pts.map(([x]) => x), 0)]] : undefined;
  return { n: used.length, W, weightN: (W / 1000) * CFG.g, intercept, slopeFree, r2, angles: angles.length, flags, series: used.length ? [{ name: 'F against sin θ', points: pts, line }] : [] };
}
export { slideKind };
