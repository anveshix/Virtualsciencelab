/**
 * XII-PHY-A03 — what is on the bench, and what a student's notebook comes to. Pure.
 *
 * The bench is the bridge kit's (shared/bridge) with two coils on boards as the unknowns. What stands in the unknown's gap — coil A, coil B, the two in series, the two in
 * parallel — is found from the leads; the student writes the next row under the heading they believe is on the bench, and the notebook says if the leads disagree.
 */
import { BRIDGE_PARTS, analyseBalance, EMPTY_BALANCE, comboBetween } from '../../../../../shared/bridge/bridgeKit.js';

export const CFG = {
  code: 'XII-PHY-A03',
  title: 'Combination of resistances',
  subtitle: 'Two coils alone, in series, in parallel: find each on the bridge and compare with the laws',
  camera: { position: [0.15, 5.0, 5.4], fov: 42, target: [0.1, 0, 0.0], min: 2.4, max: 11, polar: [0.25, 1.4] },
};

/** Three pairs of coils on the shelf. Hidden from the student: only the bridge can say what they are. */
export const PAIRS = [
  { id: 'p1', label: 'Pair 1', A: 4.74, B: 8.23 },
  { id: 'p2', label: 'Pair 2', A: 11.6, B: 6.1 },
  { id: 'p3', label: 'Pair 3', A: 2.4, B: 3.9 },
];

export const DEFS = [
  BRIDGE_PARTS.bat, BRIDGE_PARTS.key, BRIDGE_PARTS.box, BRIDGE_PARTS.br, BRIDGE_PARTS.g,
  { id: 'ca', kind: 'coil', name: 'Coil A', tag: 'Coil A', at: [0.25, 0.95], R: PAIRS[0].A, colour: '#b86a3a' },
  { id: 'cb', kind: 'coil', name: 'Coil B', tag: 'Coil B', at: [1.25, 0.95], R: PAIRS[0].B, colour: '#7b8f4e' },
];

export const LABELS = ['A', 'B', 'series', 'parallel'];
export const WORD = { A: 'Coil A', B: 'Coil B', series: 'Series', parallel: 'Parallel' };
const KEY = { 'only:ca': 'A', 'only:cb': 'B', series: 'series', parallel: 'parallel' };

/** What the leads on the bench put in a gap of the bridge: { arr: 'A'|'B'|'series'|'parallel'|null, gap: 'left'|'right'|null }. */
export function arrangementOf(leads) {
  const right = comboBetween(leads, ['ca', 'cb'], 'M', 'R'); const left = comboBetween(leads, ['ca', 'cb'], 'L', 'M');
  const key = right ?? left;
  return { arr: key ? KEY[key] : null, gap: right ? 'right' : left ? 'left' : null };
}

const none = Object.fromEntries(LABELS.map((k) => [k, EMPTY_BALANCE]));
export const EMPTY_ANALYSIS = {
  groups: none, SA: NaN, SB: NaN, Ss: NaN, Sp: NaN, pSeries: NaN, pParallel: NaN, dpSeries: NaN, dpParallel: NaN, diffSeries: NaN, diffParallel: NaN, rows: 0, flags: [], series: [],
};

const hyp = (...xs) => Math.hypot(...xs.map((x) => (Number.isFinite(x) ? x : 0)));

/** S for each arrangement from the rows of the current pair; the predictions R₁ + R₂ and R₁R₂/(R₁ + R₂) from the student's own S of each coil; how far apart they are. */
export function analyse(nb, pair) {
  const mine = nb.rows.filter((r) => r.pair === pair);
  const groups = Object.fromEntries(LABELS.map((k) => [k, analyseBalance(mine.filter((r) => r.unknown === k), WORD[k])]));
  const [A, B, Ss, Sp] = LABELS.map((k) => groups[k].S); const [dA, dB, dSs, dSp] = LABELS.map((k) => groups[k].dS);
  const pSeries = A + B; const pParallel = (A * B) / (A + B);
  const dpSeries = hyp(dA, dB); const dpParallel = hyp((dA * B * B) / (A + B) ** 2, (dB * A * A) / (A + B) ** 2);
  const diffSeries = (100 * (Ss - pSeries)) / pSeries; const diffParallel = (100 * (Sp - pParallel)) / pParallel;

  /* each group's own flags, said once when every arrangement shares them, with the names of the arrangements otherwise */
  const present = LABELS.filter((k) => groups[k].n > 0); const byText = new Map();
  for (const k of present) for (const f of groups[k].flags) byText.set(f, [...(byText.get(f) ?? []), k]);
  const flags = [...byText].map(([f, ks]) => (ks.length === present.length && present.length > 1 ? f : `${ks.map((k) => WORD[k]).join(', ')}: ${f}`));
  const wrong = mine.filter((r) => r.ok && r.arr !== r.unknown);
  if (wrong.length) flags.push(`Row${wrong.length > 1 ? 's' : ''} ${wrong.slice(0, 4).map((r) => r.n).join(', ')}${wrong.length > 4 ? '…' : ''} ${wrong.length > 1 ? 'are' : 'is'} written as ${[...new Set(wrong.slice(0, 4).map((r) => WORD[r.unknown].toLowerCase()))].join(' / ')}, but the leads on the bench joined the coils ${[...new Set(wrong.slice(0, 4).map((r) => (r.arr ? WORD[r.arr].toLowerCase() : 'in no arrangement the sheet names')))].join(' / ')}. Look at the leads, then at the heading.`);
  if (Number.isFinite(Ss) && Number.isFinite(A) && Number.isFinite(B) && Ss <= Math.max(A, B)) flags.push('A series combination cannot be smaller than one of its coils: the wiring, the heading or the readings are wrong.');
  if (Number.isFinite(Sp) && Number.isFinite(A) && Number.isFinite(B) && Sp >= Math.min(A, B)) flags.push('A parallel combination cannot be larger than one of its coils: the wiring, the heading or the readings are wrong.');
  if (nb.zeroRows.some((z) => z.current)) flags.push('A galvanometer “rest” was read with current flowing: it is not the rest.');
  if (present.length && !nb.zeroRows.length) flags.push('The rest position of the galvanometer needle was not noted with the plug out: a null is where the needle comes back to its rest, which may not be the middle mark.');
  return {
    groups, SA: A, SB: B, Ss, Sp, pSeries, pParallel, dpSeries, dpParallel, diffSeries, diffParallel, rows: mine.length, flags,
    series: LABELS.flatMap((k) => groups[k].series),
  };
}
