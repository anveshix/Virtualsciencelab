/** A tube closed below by water, a fork held over its mouth. Pure. Lengths in cm, frequencies in Hz, speeds in m/s. */
export const BORE_RADIUS = 2.0;
export const FORKS = { f256: 256, f288: 288, f320: 320, f384: 384, f512: 512 };
export const MAX_COLUMN = 98; export const MIN_COLUMN = 2;
export const soundSpeed = (t) => 331.3 + 0.606 * t;
const BETA = 0.045;

export const drawHidden = (rnd) => ({ e: 0.6 * BORE_RADIUS + (rnd() - 0.5) * 0.1, f: Object.fromEntries(Object.entries(FORKS).map(([k, f]) => [k, f * (0.998 + rnd() * 0.004)])) });
export const freshBench = () => ({ fork: 'f512', temp: 27, coarse: 40, fine: 0, resonance: 'first', ring: 0 });

export const column = (s) => Math.min(MAX_COLUMN, Math.max(MIN_COLUMN, Math.round((s.coarse + s.fine) * 100) / 100));
export const quarterWave = (s) => (soundSpeed(s.temp) / s.hidden.f[s.fork] / 4) * 100;
/** The column that resonates in the n-th mode (n = 1, 2, …), cm. */
export const resonanceAt = (s, n) => (2 * n - 1) * quarterWave(s) - s.hidden.e;
export const nearestMode = (s, L) => Math.max(1, Math.round(((L + s.hidden.e) / quarterWave(s) + 1) / 2));
/** How strongly the column answers the fork: 1 at resonance, weaker in higher modes. */
export function response(s, L = column(s)) {
  const phase = ((2 * Math.PI) / (4 * quarterWave(s))) * (L + s.hidden.e);
  const n = nearestMode(s, L);
  return (BETA / Math.hypot(Math.cos(phase), BETA)) * (1 - 0.1 * (n - 1));
}
/** What the ear (or a sound-level meter) gets: fork strength times the column's answer, over the noise of the room. */
export const loudness = (s) => Math.round(Math.min(100, 4 + 96 * s.ring * (0.08 + 0.92 * response(s))));

export function advance(s, dt) {
  if (s.ring <= 0) return { patch: null, faded: false };
  const ring = s.ring * Math.exp(-dt / (10 * Math.sqrt(256 / FORKS[s.fork])));
  return ring < 0.04 ? { patch: { ring: 0 }, faded: true } : { patch: { ring }, faded: false };
}

export function readRow(s, { g }, parallax) {
  if (s.ring <= 0) return { refuse: ['silent', 'The fork has stopped', 'Strike it again: a level cannot be judged in silence.'] };
  const L = Math.round((column(s) + parallax + g() * 0.04) * 10) / 10;
  const n = s.resonance === 'first' ? 1 : 2; const mode = nearestMode(s, column(s));
  return {
    row: {
      n: s.rows.length + 1, fork: `${FORKS[s.fork]} Hz`, forkKey: s.fork, f: FORKS[s.fork], res: n === 1 ? '1st' : '2nd', mode: n, L, temp: s.temp,
      truth: { off: Math.abs(column(s) - resonanceAt(s, mode)), wrongMode: mode !== n, eye: s.eye },
    },
  };
}

export function analyse(rows) {
  const pairs = [];
  for (const one of rows.filter((r) => r.mode === 1)) {
    const two = [...rows].reverse().find((r) => r.mode === 2 && r.forkKey === one.forkKey && r.temp === one.temp);
    if (two && !pairs.some((p) => p.key === `${one.forkKey}@${one.temp}`)) pairs.push({ key: `${one.forkKey}@${one.temp}`, v: (2 * one.f * (two.L - one.L)) / 100, e: (two.L - 3 * one.L) / 2, temp: one.temp });
  }
  const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
  const v = mean(pairs.map((p) => p.v)); const e = mean(pairs.map((p) => p.e));
  const firsts = rows.filter((r) => r.mode === 1 && r.temp === rows.at(-1)?.temp);
  let fit = null;
  if (new Set(firsts.map((r) => r.forkKey)).size >= 2) {
    const pts = firsts.map((r) => [1000 / r.f, r.L]); const n = pts.length;
    const mx = mean(pts.map((p) => p[0])); const my = mean(pts.map((p) => p[1]));
    const slope = pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0);
    fit = { slope, v: 40 * slope, e: slope * mx - my, xmin: Math.min(...pts.map((p) => p[0])), xmax: Math.max(...pts.map((p) => p[0])), n };
  }
  const single = mean(firsts.map((r) => (4 * r.f * (r.L + 0.6 * BORE_RADIUS)) / 100));
  const flags = [];
  if (rows.some((r) => r.truth.wrongMode)) flags.push('A level was labelled as the wrong resonance: the second is about three times as long as the first.');
  if (rows.some((r) => r.truth.off > 0.6)) flags.push('A level was noted away from the loudest point: approach it from both sides and take the swell.');
  if (rows.some((r) => r.truth.eye !== 'centre')) flags.push('The water level was read from above or below.');
  if (rows.length && !pairs.length) flags.push('Find both resonances with one fork: the difference of the two lengths does not need the end correction.');
  if (new Set(rows.map((r) => r.temp)).size > 1) flags.push('The temperature changed between readings, and the speed of sound with it.');
  const series = firsts.length ? [{ name: 'first resonance length', points: firsts.map((r) => [1000 / r.f, r.L]), ...(fit ? { line: [[fit.xmin, (fit.v * fit.xmin) / 40 - fit.e], [fit.xmax, (fit.v * fit.xmax) / 40 - fit.e]] } : {}) }] : [];
  return { n: rows.length, v, e, fit, single, flags, series };
}
