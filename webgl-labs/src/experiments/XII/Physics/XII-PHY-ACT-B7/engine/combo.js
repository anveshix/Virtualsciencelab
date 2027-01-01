/**
 * XII-PHY-ACT-B7 — two lenses from the shelf in one holder, a distant window or tree, a card. Pure. The holder's reference plane is the middle of the pair; the
 * card is v cm behind it on the rail. The picture is made in three colours because glass bends blue more than red, so where the picture is "sharp" is a compromise.
 */
import { BANDS, imagesOf, makeLens, pairAt, sigmaOf, thinCombo } from '../../../../../shared/imaging/physics.js';

export const STOP = 1.2;                       // cm: the holder's opening, smaller than the glass, so a lens that is a little off the axis is still filled
const L = (f, mark, ap = 2.5, t = 0.5) => ({ mark, def: makeLens({ f, t, ap }) });
/** The shelf. `mark` is what the lens says it is; `def.f` is what the glass really does. */
export const SHELF = {
  c10: { label: '+10 cm', ...L(10.2, 10) }, c15: { label: '+15 cm', ...L(14.6, 15) }, c20: { label: '+20 cm', ...L(20.5, 20) }, c30: { label: '+30 cm', ...L(29.4, 30) },
  d20: { label: '−20 cm', ...L(-19.6, -20) }, d30: { label: '−30 cm', ...L(-30.8, -30) },
};
export const TARGETS = [6, 8.57, 12, 20, 60];
export const OBJECTS = { window: { label: 'the window' }, tree: { label: 'the tall tree' } };
export const WINDOW_H = 120;                    // cm: the window is 1.2 m tall; the tree is taken as the same size in the picture
export const LIMITS = { v: [2, 90] };
export const PX = 100;                          // pixels per cm on the magnified card
export const EYE = { w: 3, h: 2 };              // cm of the card seen through the magnifier

const memo = new Map();
/** Everything the bench shows, from the true positions. */
export function look(s) {
  const key = [s.a, s.b, s.gap, s.mount, s.object, s.v, s.hidden.dec, s.hidden.dv, s.hidden.D[s.object]].join('|');
  if (memo.has(key)) return memo.get(key);
  const A = SHELF[s.a].def; const B = SHELF[s.b].def; const dy = s.mount === 'seated' ? 0 : s.hidden.dec; const D = s.hidden.D[s.object]; const v = s.v + s.hidden.dv;
  const ch = {}; const cards = {};
  for (const [name, band] of Object.entries(BANDS)) { const g = pairAt(A, B, { gap: s.gap, dy, nm: band.nm, stop: STOP }); ch[name] = imagesOf(g, D); cards[name] = ch[name].at(v); }
  const g = ch.green; const real = g.real; const card = cards.green;
  const sig = Object.fromEntries(Object.entries(cards).map(([k, c]) => [k, c ? sigmaOf(c.rho) : Infinity]));
  const mean = Math.sqrt((sig.red ** 2 + sig.green ** 2 + sig.blue ** 2) / 3);
  const best = ch.green.real ? Math.sqrt(((sigmaOf(ch.red.real?.rho ?? 9) ** 2) + (sigmaOf(ch.green.real.rho) ** 2) + (sigmaOf(ch.blue.real?.rho ?? 9) ** 2)) / 3) : null;
  const out = { v, D, ch, cards, real, sig, mean, best, power: real ? 1 : 0 };
  if (memo.size > 300) memo.clear();
  memo.set(key, out);
  return out;
}
/** Is there a picture on the card? */
export const seen = (V) => Boolean(V.real) && V.mean < 1.2;

/** The marked powers and the textbook prediction from the marks, for the student's own check. */
export const powerOf = (id) => 100 / SHELF[id].mark;
export const predicted = (a, b, gap) => thinCombo(SHELF[a].mark, SHELF[b].mark, gap);

const num = (x) => typeof x === 'number' && Number.isFinite(x);
const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);

export function analyse(rows, state) {
  const out = { n: rows.length, best: null, hits: 0, pairs: 0, add: NaN, gapShift: NaN, flags: [], target: state?.target };
  if (!rows.length) return out;
  const flags = new Set(); const has = (k) => rows.some((r) => r.truth[k]); const tgt = state.target;
  const good = rows.filter((r) => num(r.F) && r.F > 0);
  out.pairs = new Set(good.map((r) => [r.a, r.b].sort().join('+'))).size;
  const tol = Math.max(0.06 * tgt, 0.4); const hit = good.filter((r) => Math.abs(r.F - tgt) <= tol); out.hits = hit.length;
  out.best = good.length ? [...good].sort((p, q) => Math.abs(p.F - tgt) - Math.abs(q.F - tgt))[0] : null;
  const contact = good.filter((r) => r.d < 0.05 && r.mounted);
  if (contact.length) out.add = mean(contact.map((r) => r.P / (powerOf(r.a) + powerOf(r.b))));
  for (const r of good) { const twin = good.find((q) => q !== r && q.a === r.a && q.b === r.b && q.d < 0.05 && r.d > 0.3); if (twin) { out.gapShift = r.F - twin.F; break; } }
  if (has('loose')) flags.add('Some readings were taken with the lenses not seated on a common axis: the picture is smeared by aberration and the sharpest place is a guess. Seat them in the holder first.');
  if (has('near')) flags.add('For a long focal length a window 10 m away is not “at infinity”: the picture forms beyond the focus by F²/D, so the measured distance is longer than F. Use the far tree.');
  if (has('coarse')) flags.add('On some readings the rule’s least count was more than 2 % of the distance read: a finer rule would tell more.');
  if (has('gap')) flags.add('Some pairs were held apart: the powers then do not simply add (1/F = 1/f₁ + 1/f₂ − d/f₁f₂), and the combination is weaker. Keep those readings apart from the check of addition.');
  if (good.length && out.pairs < 3) flags.add(`Only ${out.pairs} pair${out.pairs === 1 ? '' : 's'} tried: use at least three different pairs, so the addition rule can be checked.`);
  if (good.length && !out.hits) flags.add(`No pair yet gives ${tgt} cm to within ${Math.max(0.06 * tgt, 0.4).toFixed(1)} cm. Work the powers out: 1/F in metres gives dioptre, and powers add (a concave lens counts negative).`);
  if (rows.length < 3) flags.add(`Only ${rows.length} trial${rows.length === 1 ? '' : 's'}: take at least three.`);
  if (good.length && !contact.length) flags.add('No reading of a pair in contact, seated: the addition of powers is not checked.');
  out.flags = [...flags];
  return out;
}
