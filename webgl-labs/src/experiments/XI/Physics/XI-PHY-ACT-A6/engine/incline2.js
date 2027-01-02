/**
 * A ball rolling on two boards joined at the bottom. Pure. The coordinate s runs along the track from the join: negative up the release board, positive up the far
 * board; `v` is along +s. The ball rolls without slipping (a = g sinθ / (1 + I/mr²) = 5/7 g sinθ), loses energy to rolling resistance and to the jolt at the join.
 */
import { parallaxOf } from '../../../../../shared/station/createStation.js';

export const CFG = {
  code: 'XI-PHY-ACT-A6', g: 9.81, length: 0.6,
  camera: { position: [0, 1.9, 4.6], fov: 40, target: [0, 0.42, 0], min: 1, max: 8 },
};
export const TRACKS = { polished: { label: 'polished', mu: 0.0105 }, rough: { label: 'rough', mu: 0.034 } };
const DEG = Math.PI / 180;

export const drawHidden = (rnd) => ({
  mass: 0.028 + (rnd() - 0.5) * 0.002, mu: Object.fromEntries(Object.keys(TRACKS).map((k) => [k, TRACKS[k].mu * (0.93 + rnd() * 0.14)])),
  jolt: 0.012 + rnd() * 0.008, tilt: (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.6),                                  // base off level, degrees (+ raises the far end)
});
export const freshBench = () => ({ theta1: 15, theta2: 15, mark: 45, track: 'polished', screw: 0, gentle: 'gentle', s: -0.45, v: 0, top: null, peak: 0, weighed: null, shots: 0 });

export const baseTilt = (s) => (s.hidden.tilt + s.screw) * DEG;
/** The slope of each board to the horizontal, as the ball feels it. */
export const slopes = (s) => ({ a1: s.theta1 * DEG - baseTilt(s), a2: s.theta2 * DEG + baseTilt(s) });
export const release = (s) => s.mark / 100;
/** The release mark as the eye reads it on the near scale (cm). */
export const seenMark = (s) => Math.round((s.mark + parallaxOf(s.eye, 0.4)) * 10) / 10;

function accel(s, x, v) {
  const { a1, a2 } = slopes(s); const th = x < 0 ? a1 : a2; const dirUp = x < 0 ? -1 : 1;             // uphill direction in s
  const along = -CFG.g * Math.sin(th) * dirUp * (5 / 7);
  const res = (5 / 7) * s.hidden.mu[s.track] * CFG.g * Math.cos(th);
  return v === 0 ? along : along - Math.sign(v) * res;
}

export function advance(s, dt) {
  if (s.ball === 'held' || s.ball === 'rest') return { patch: null };
  let x = s.s; let v = s.v; let top = s.top;
  const a = accel(s, x, v);
  let nv = v + a * dt; let nx = x + ((v + nv) / 2) * dt;
  if (x < 0 !== nx < 0 && Math.abs(nv) > 0.02) nv *= Math.sqrt(1 - s.hidden.jolt);                   // the jolt where the boards meet
  if (v > 0 && nv <= 0 && nx > 0 && top === null) top = nx;                                              // first turn on the far side: the highest point it reaches
  if (Math.sign(v) !== Math.sign(nv) && v !== 0) { nv = 0; if (Math.abs(nx) < 0.012) return { patch: { s: 0, v: 0, top }, event: 'REST' }; }
  if (Math.abs(nx) < 0.006 && Math.abs(nv) < 0.05) return { patch: { s: 0, v: 0, top }, event: 'REST' };
  if (nx <= -CFG.length) { nx = -CFG.length; nv = 0; }
  if (nx >= CFG.length) { nx = CFG.length; nv = 0; top = CFG.length; }
  return { patch: { s: nx, v: nv, top } };
}

/** The far-side highest point as the eye marks it (cm up the board): read to 2 mm by a quick eye. */
export const seenTop = (s) => (s.top === null ? null : Math.round(Math.max(0, s.top * 100 + s.seen + parallaxOf(s.eye, 0.5)) * 5) / 5);
export const height = (cm, theta) => cm * Math.sin(theta * DEG);                                         // heights the student computes from the scale and the angle set

export function readRow(s) {
  if (s.top === null) return { refuse: ['no-top', 'Nothing to read yet', 'Release the ball and watch for the highest point it reaches on the far board.'] };
  const h1 = height(s.markRead, s.theta1); const h2 = height(seenTop(s), s.theta2);
  const m = s.weighed ?? 30;
  return {
    row: {
      n: s.rows.length + 1, track: TRACKS[s.track].label, theta1: s.theta1, theta2: s.theta2, s1: s.markRead, s2: seenTop(s), h1: +h1.toFixed(2), h2: +h2.toFixed(2), ratio: +(h2 / h1).toFixed(3),
      pe1: +((m / 1000) * CFG.g * h1 * 10).toFixed(2), pe2: +((m / 1000) * CFG.g * h2 * 10).toFixed(2), lost: +((m / 1000) * CFG.g * (h1 - h2) * 10).toFixed(2),
      truth: { weighed: s.weighed !== null, level: Math.abs(s.hidden.tilt + s.screw), gentle: s.gentleShot, eye: s.eye },
    },
  };
}

export function analyse(rows) {
  const ok = rows.filter((r) => r.truth.gentle === 'gentle');
  const byTrack = [...new Set(ok.map((r) => r.track))].map((t) => {
    const g = ok.filter((r) => r.track === t); const mean = g.reduce((p, r) => p + r.ratio, 0) / g.length;
    return { track: t, n: g.length, ratio: mean, spread: g.length > 1 ? Math.max(...g.map((r) => r.ratio)) - Math.min(...g.map((r) => r.ratio)) : NaN };
  });
  const flags = [];
  const pushed = rows.filter((r) => r.truth.gentle !== 'gentle');
  if (pushed.length) flags.push(`Row ${pushed.map((r) => r.n).join(', ')}: the ball was pushed — it started with energy of its own, so left out.`);
  if (ok.some((r) => r.ratio > 1)) flags.push('A ball cannot climb higher than it started: a push, a sloping base or a bad mark.');
  const repeats = Object.values(ok.reduce((m, r) => { const k = `${r.track}|${r.theta1}|${r.theta2}|${r.s1}`; m[k] = (m[k] ?? 0) + 1; return m; }, {}));
  if (ok.length && Math.max(0, ...repeats) < 3) flags.push('Release at least three times from the same mark to see that the highest point repeats.');
  if (ok.length >= 3 && new Set(ok.map((r) => r.s1)).size < 2) flags.push('Try other release heights: is the ratio the same?');
  if (ok.length >= 3 && byTrack.length < 2) flags.push('Repeat on the rough track: where does the energy go?');
  if (ok.some((r) => r.truth.level > 0.2)) flags.push('The base was not level: one board was steeper than you set it, and the ratio is shifted.');
  if (ok.some((r) => !r.truth.weighed)) flags.push('The ball was not weighed: 30 g was taken for granted (the ratio does not care; the joules do).');
  const series = byTrack.map((g) => ({ name: `${g.track}: h2 against h1`, points: ok.filter((r) => r.track === g.track).map((r) => [r.h1, r.h2]), line: [[0, 0], [Math.max(...ok.map((r) => r.h1)), g.ratio * Math.max(...ok.map((r) => r.h1))]] }));
  return { n: ok.length, byTrack, flags, series };
}
