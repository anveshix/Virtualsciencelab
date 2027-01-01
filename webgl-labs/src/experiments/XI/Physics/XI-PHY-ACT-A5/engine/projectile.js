/** A steel ball from a spring launcher, with air drag. Pure. SI units. */
import { parallaxOf } from '../../../../../shared/station/createStation.js';

export const CFG = {
  code: 'XI-PHY-ACT-A5', g: 9.81, rho: 1.2, cd: 0.47, dMm: 16, massG: 16.7,
  camera: { position: [0, 1.85, 5.35], fov: 40, target: [0, 0.55, 0], min: 1, max: 9 },
};
const DEG = Math.PI / 180;

export const drawHidden = (rnd) => ({
  speed: { 1: 4.35 + rnd() * 0.15, 2: 5.3 + rnd() * 0.18, 3: 6.15 + rnd() * 0.2 }, tilt: (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.7), play: 0.22, jitter: 0.0035,
});
export const freshBench = () => ({ angle: 30, spring: 2, screw: 0, shots: [], flight: null, read: 0 });

const drag = (v) => (0.5 * CFG.rho * CFG.cd * Math.PI * (CFG.dMm / 2000) ** 2 * v * v) / (CFG.massG / 1000);
/** One step of the flight (semi-implicit with drag). */
export function fly(p, dt) {
  const v = Math.hypot(p.vx, p.vy); const a = v > 0 ? drag(v) / v : 0;
  const vx = p.vx - a * p.vx * dt; const vy = p.vy - (CFG.g + a * p.vy) * dt;
  return { x: p.x + ((p.vx + vx) / 2) * dt, y: p.y + ((p.vy + vy) / 2) * dt, vx, vy, t: p.t + dt };
}
/** The range of a shot with this speed and true angle, integrated to the floor. */
export function rangeOf(u, angleDeg, h = 1 / 2000) {
  let p = { x: 0, y: 0, vx: u * Math.cos(angleDeg * DEG), vy: u * Math.sin(angleDeg * DEG), t: 0 };
  while (p.y >= 0) { const q = fly(p, h); if (q.y < 0) { const f = p.y / (p.y - q.y); return { R: p.x + (q.x - p.x) * f, T: p.t + h * f }; } p = q; }
  return { R: p.x, T: p.t };
}
export const trueAngle = (s, noise = 0) => s.angle + s.hidden.tilt + s.screw + noise;
export const shownAngle = (s) => s.angle + parallaxOf(s.eye, 0.9);
/** What the tape reads (cm) at the latest mark. */
export const tapeReading = (s) => (s.shots.length ? s.shots.at(-1).R * 100 + parallaxOf(s.eye, 0.8) : 0);

export function advance(s, dt) {
  if (!s.flight) return { patch: null };
  let p = s.flight;
  const q = fly(p, dt);
  if (q.y < 0 && p.vy < 0) {
    const f = p.y / (p.y - q.y); const R = p.x + (q.x - p.x) * f;
    return { patch: { flight: null, shots: [...s.shots, { id: s.shots.length + 1, R, T: p.t + dt * f, angle: p.angle, spring: p.spring, apex: p.apex }] }, event: 'LAND' };
  }
  return { patch: { flight: { ...p, ...q, apex: Math.max(p.apex, q.y) } } };
}

export function readRow(s) {
  const last = s.shots.at(-1);
  if (!last) return { refuse: ['no-shot', 'Fire a shot first', 'Then read the mark along the tape.'] };
  if (s.read >= last.id) return { refuse: ['read', 'That mark is already written down', 'Fire again.'] };
  const angle = Math.round(shownAngle(s) * 2) / 2; const R = Math.round(tapeReading(s) * 2) / 2;
  return {
    row: { n: s.rows.length + 1, angle, spring: last.spring, R: +(R / 100).toFixed(3), sin2: +Math.sin(2 * angle * DEG).toFixed(4), time: +last.T.toFixed(2), apex: +last.apex.toFixed(2), truth: { shot: last.id, level: Math.abs(s.hidden.tilt + s.screw), eye: s.eye, setAngle: last.angle } },
  };
}

export function analyse(rows) {
  const springs = [...new Set(rows.map((r) => r.spring))].sort();
  const groups = springs.map((sp) => {
    const g = rows.filter((r) => r.spring === sp);
    const angles = [...new Set(g.map((r) => r.angle))].sort((a, b) => a - b);
    const means = angles.map((a) => { const k = g.filter((r) => r.angle === a); return { angle: a, R: k.reduce((p, r) => p + r.R, 0) / k.length, n: k.length, spread: k.length > 1 ? Math.max(...k.map((r) => r.R)) - Math.min(...k.map((r) => r.R)) : NaN }; });
    const K = g.reduce((p, r) => p + r.R * r.sin2, 0) / g.reduce((p, r) => p + r.sin2 * r.sin2, 0);
    const best = means.reduce((a, b) => (b.R > a.R ? b : a), means[0]);
    const pairs = means.flatMap((m) => means.filter((q) => q.angle > m.angle && Math.abs(q.angle + m.angle - 90) <= 1).map((q) => ({ low: m, high: q })));
    return { spring: sp, n: g.length, angles: angles.length, means, u: Math.sqrt(K * CFG.g), best, pairs, K };
  });
  const flags = [];
  if (groups.some((g) => g.angles < 5)) flags.push('Fire at five or more angles with each spring setting to see the shape of R against θ.');
  if (groups.some((g) => !g.pairs.length && g.angles >= 3)) flags.push('Include a complementary pair, such as 30° and 60°.');
  if (rows.length >= 3 && groups.every((g) => g.means.every((m) => m.n < 2))) flags.push('Repeat each angle: one shot per angle hides the scatter.');
  if (rows.some((r) => r.truth.level > 0.25)) flags.push('The launcher base was not level: every angle is off by the same amount, and complementary angles no longer match.');
  if (rows.some((r) => r.truth.eye !== 'centre')) flags.push('The scales were read from one side.');
  const series = groups.map((g) => {
    const line = Array.from({ length: 19 }, (_, i) => [i * 5, g.K * Math.sin(2 * i * 5 * DEG)]);
    return { name: `spring ${g.spring}`, points: rows.filter((r) => r.spring === g.spring).map((r) => [r.angle, r.R]), line };
  });
  return { n: rows.length, groups, flags, series };
}
