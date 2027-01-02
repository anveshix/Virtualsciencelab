/** A hand-ruled paper scale. Pure. Lengths in cm. */
import { parallaxOf } from '../../../../../shared/station/createStation.js';

export const CFG = {
  code: 'XI-PHY-ACT-A1', strip: 15, edge: 0.3, curl: 0.982,
  camera: { position: [0, 2.35, 1.9], fov: 40, target: [0, 0, 0.02], min: 1, max: 6 },
};
export const LCS = { lc10: 1, lc05: 0.5, lc02: 0.2, lc01: 0.1 };
export const OBJECTS = {
  pencil: { label: 'Pencil', L: 11.34, h: 0.8 }, eraser: { label: 'Eraser', L: 4.27, h: 1.1 }, card: { label: 'Visiting card', L: 8.56, h: 0.05 },
  clip: { label: 'Paper clip', L: 3.31, h: 0.1 }, spoon: { label: 'Spoon', L: 14.18, h: 0.6 },
};
export const POINTS = { sharp: { label: 'sharp', sigma: 0.008, width: 0.02 }, blunt: { label: 'blunt', sigma: 0.045, width: 0.09 } };

export const drawHidden = (rnd) => ({ lengths: Object.fromEntries(Object.entries(OBJECTS).map(([k, o]) => [k, +(o.L + (rnd() - 0.5) * 0.3).toFixed(3)])) });
export const freshBench = () => ({ lc: 'lc02', point: 'sharp', marks: null, object: 'pencil', start: 'zero', flat: 'flat', checked: null });

/** Mark positions (cm from the zero mark): the zero is drawn first and defines the origin; every later mark carries the hand's scatter. */
export function ruleMarks(lc, point, g) {
  const d = LCS[lc]; const n = Math.round(CFG.strip / d);
  return Array.from({ length: n + 1 }, (_, i) => (i === 0 ? 0 : +(i * d + g() * POINTS[point].sigma).toFixed(4)));
}
/** Where the marks lie along the bench: a curled strip spans less than its marks claim. */
export const laid = (s) => (s.marks ?? []).map((x) => x * (s.flat === 'flat' ? 1 : CFG.curl));
/** Where the far end of the object appears against the strip (cm from the zero mark), parallax and all. */
export const endAt = (s) => s.hidden.lengths[s.object] - (s.start === 'edge' ? CFG.edge : 0) + parallaxOf(s.eye, 0.02 + 0.07 * OBJECTS[s.object].h);
export function nearest(marks, x) { let best = 0; for (let i = 1; i < marks.length; i += 1) if (Math.abs(marks[i] - x) < Math.abs(marks[best] - x)) best = i; return best; }

export function readRow(s) {
  if (!s.marks) return { refuse: ['unruled', 'The strip is blank', 'Rule the divisions on it first.'] };
  const m = laid(s); const e = endAt(s); const d = LCS[s.lc];
  if (e > m.at(-1) + d / 2) return { refuse: ['too-long', 'The object runs past the end of the strip', 'Choose a shorter object.'] };
  const k = nearest(m, e); const reading = +(k * d).toFixed(2);
  return {
    row: {
      n: s.rows.length + 1, object: OBJECTS[s.object].label, lc: d, divisions: k, reading, maxError: +(d / 2).toFixed(2), pct: +(((d / 2) / reading) * 100).toFixed(2),
      truth: { key: s.object, point: s.point, start: s.start, flat: s.flat, eye: s.eye, checked: !!s.checked },
    },
  };
}

/** The metre rule beside the strip: the worst mark, read to the nearest 0.02 cm by eye. */
export function worstMark(s) {
  const d = LCS[s.lc];
  return Math.round(Math.max(...laid(s).map((x, i) => Math.abs(x - i * d))) * 50) / 50;
}

export function analyse(rows) {
  const keys = [...new Set(rows.map((r) => `${r.object}|${r.lc}`))];
  const groups = keys.map((k) => {
    const g = rows.filter((r) => `${r.object}|${r.lc}` === k); const mean = g.reduce((p, r) => p + r.reading, 0) / g.length;
    return { object: g[0].object, lc: g[0].lc, n: g.length, mean, pct: ((g[0].lc / 2) / mean) * 100 };
  });
  const flags = [];
  if (rows.length && new Set(rows.map((r) => r.lc)).size < 2) flags.push('Measure the same object with a finer scale and compare the percentage errors.');
  if (groups.some((g) => g.n < 3)) flags.push('Measure each length at least three times, lifting and replacing the object.');
  if (rows.some((r) => r.truth.point === 'blunt')) flags.push('A blunt pencil draws marks as thick as a fine division: the least count promises more than the scale can deliver.');
  if (rows.some((r) => r.truth.start === 'edge')) flags.push('The object was butted against the edge of the paper, not the zero mark: those lengths are short by the margin.');
  if (rows.some((r) => r.truth.flat === 'curled')) flags.push('The strip was not lying flat: its marks stood closer together than you ruled them.');
  if (rows.some((r) => r.truth.eye !== 'centre')) flags.push('Read from one side: parallax shifted the end of the object against the marks.');
  if (rows.some((r) => !r.truth.checked)) flags.push('Compare the scale with the metre rule before you trust it.');
  const series = groups.length ? [{ name: 'maximum error as a percentage', points: rows.map((r) => [r.lc, r.pct]) }] : [];
  return { n: rows.length, groups, flags, series };
}
