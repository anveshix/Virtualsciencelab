/**
 * XII-PHY-ACT-B6 — a candle, a convex lens or a concave mirror, a card. Pure. The flame is on the rail at −u (its middle on the bench's axis), the lens or the
 * mirror at 0, the card on the side the picture falls. Where the picture is and how big it is are the rays (../../../../../shared/imaging/physics.js); this file
 * is the bench around them: what is on the shelf, what is not quite where its mark says, how the room and the flame change what can be seen.
 */
import { CARD, glassAt, imagesOf, makeLens, mirrorAt, natureOf, sigmaOf } from '../../../../../shared/imaging/physics.js';

/** On the shelf. `mark` is what the holder says; `def.f` is what the glass really does. */
export const ITEMS = {
  lens: {
    f10: { label: 'Convex lens marked 10 cm', mark: 10, def: makeLens({ f: 10.3, t: 0.5, ap: 1.7 }) },
    f15: { label: 'Convex lens marked 15 cm', mark: 15, def: makeLens({ f: 14.7, t: 0.5, ap: 2.0 }) },
    f20: { label: 'Convex lens marked 20 cm', mark: 20, def: makeLens({ f: 20.4, t: 0.45, ap: 2.2 }) },
  },
  mirror: {
    m12: { label: 'Concave mirror marked 12 cm', mark: 12, def: { f: 11.8, ap: 2.2 } },
    m18: { label: 'Concave mirror marked 18 cm', mark: 18, def: { f: 18.5, ap: 2.6 } },
  },
};
export const FIRST = { lens: 'f15', mirror: 'm12' };
export const H0 = 8;                 // cm: the flame's middle above the bench
export const EDGE = 0.9;             // cm: half a holder's width: what measuring from its edge instead of its mark adds
export const PX = 34;                // pixels per cm on the card
export const RANGE = { ho: 4, hi: CARD.h };   // cm: the length of the ruler each pair of cursors moves on
export const LIMITS = { u: [5, 75], v: [4, 85] };
export const ROOM = { dark: 1, lit: 0.16 };   // how much of the picture's contrast survives
export const FLAME_SIZE = 0.2;                // half-width of a flame as a fraction of its height

/** A flame's flicker as a fraction of its height: a sum of incommensurate sines, so it never repeats within a reading. */
export const flick = (t, a) => a * (0.55 * Math.sin(t * 46) + 0.3 * Math.sin(t * 75 + 1.3) + 0.15 * Math.sin(t * 113 + 2.1));
export const amplitude = (air) => (air === 'draught' ? 0.13 : 0.025);

export const itemOf = (s) => ITEMS[s.element][s.item];
/** The element as the tracer takes it, at its true height. */
export function rig(s) {
  const def = itemOf(s).def; const yE = s.hidden.ly + s.lensH;
  if (s.element === 'lens') { const G = glassAt(def, 0, yE); return { seq: G.pass(1), reach: -def.t / 2, h0: yE, semi: def.ap, dir: 1, xE: 0, yE, f: G.fParaxial() }; }
  return { seq: [mirrorAt(def, 0, yE)], reach: 0, h0: yE, semi: def.ap, dir: -1, xE: 0, yE, f: def.f };
}

const memo = new Map();
/** Everything the bench shows at these settings, from the true positions. */
export function look(s) {
  const key = [s.element, s.item, s.u, s.v, s.lensH, s.screenH, s.hidden.ly, s.hidden.sy, s.hidden.du, s.hidden.dv].join('|');
  if (memo.has(key)) return memo.get(key);
  const g = rig(s); const u = s.u + s.hidden.du; const v = s.v + s.hidden.dv;
  const img = imagesOf(g, u);
  const card = img.at(g.dir > 0 ? v : -v);
  const yCard = s.hidden.sy + s.screenH;
  const sigma = card ? sigmaOf(card.rho) : Infinity;
  const nature = natureOf(img, u, g.f);
  const out = { g, u, v, img, card, sigma, nature, f: g.f, yCard, off: card ? card.y - yCard : NaN, sharp: img.real ? sigmaOf(img.real.rho) : null };
  if (card) { const half = Math.abs(card.scale) * s.hidden.ho * 0.5; out.clipped = Math.abs(card.y - yCard) + half > CARD.h / 2 - 0.05; out.onCard = Math.abs(card.y - yCard) - half < CARD.h / 2; }
  if (memo.size > 300) memo.clear();
  memo.set(key, out);
  return out;
}
/** Is there a picture on the card a student could measure? */
export const seen = (s, V = look(s)) => s.candle === 'lit' && Boolean(V.card) && V.sigma < 1.4 && V.onCard !== false;

export const region = (u, mark) => (u > 2.2 * mark ? 'beyond' : u > 1.8 * mark ? 'twoF' : u > 1.15 * mark ? 'between' : u > 0.85 * mark ? 'atF' : 'inside');
export const REGIONS = { beyond: 'beyond 2F', twoF: 'at 2F', between: 'between F and 2F', atF: 'at F', inside: 'inside F' };

const num = (x) => typeof x === 'number' && Number.isFinite(x);
const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);

const CLAIM_TEXT = { real: 'real', virtual: 'virtual', erect: 'erect', inverted: 'inverted', enlarged: 'enlarged', diminished: 'diminished', 'same size': 'the same size' };
/** What a student's claim gets wrong, from the true magnification (lenient near 1). */
export function wrongClaims(claim, T) {
  const bad = [];
  if (claim.kind !== T.kind) bad.push('real or virtual');
  if (claim.orient !== T.orient) bad.push('erect or inverted');
  const a = Math.abs(T.m);
  const ok = claim.size === 'enlarged' ? a >= 0.97 : claim.size === 'diminished' ? a <= 1.03 : a > 0.85 && a < 1.15;
  if (!ok) bad.push('size');
  return bad;
}
export const claimText = (c) => [c.kind, c.orient, c.size].map((k) => CLAIM_TEXT[k] ?? '—').join(', ');

export function analyse(rows, state) {
  const out = { n: rows.length, real: 0, virtual: 0, f: NaN, sd: NaN, fm: NaN, fx: NaN, mAt2f: NaN, ratio: NaN, flags: [], series: [] };
  if (!rows.length) return out;
  const flags = new Set(); const has = (k) => rows.some((r) => r.truth[k]);
  const real = rows.filter((r) => !r.virtual && num(r.v) && num(r.hi));
  out.real = real.length; out.virtual = rows.length - real.length;
  if (real.length) {
    const fs = real.map((r) => (r.u * r.v) / (r.u + r.v)); out.f = mean(fs);
    out.sd = Math.sqrt(fs.reduce((a, x) => a + (x - out.f) ** 2, 0) / Math.max(1, fs.length - 1));
    const fms = real.filter((r) => num(r.m) && r.m > 0).map((r) => (r.u * r.m) / (1 + r.m)); if (fms.length) out.fm = mean(fms);
    const ratios = real.filter((r) => r.m > 0).map((r) => r.m / (r.v / r.u)); if (ratios.length) out.ratio = mean(ratios);
    const sorted = [...real].sort((a, b) => a.u - b.u); let cross = NaN;
    for (let k = 1; k < sorted.length; k += 1) { const a = sorted[k - 1]; const b = sorted[k]; if ((a.u - a.v) * (b.u - b.v) < 0) { const w = (a.u - a.v) / ((a.u - a.v) - (b.u - b.v)); cross = (a.u + w * (b.u - a.u)) / 2; } }
    out.fx = cross;
    const f0 = out.f; const near = [...real].sort((a, b) => Math.abs(a.u - 2 * f0) - Math.abs(b.u - 2 * f0))[0];
    if (near && Math.abs(near.u - 2 * f0) < 0.25 * f0) out.mAt2f = near.m;
    const top = Math.max(...real.map((r) => r.u)) * 1.1; const lo = Math.min(...real.map((r) => r.u)) * 0.9;
    out.series = [{ name: 'v against u (real images)', points: [...real].sort((a, b) => a.u - b.u).map((r) => [r.u, r.v]) }];
    if (f0 > 0) { const pts = []; for (let k = 0; k <= 40; k += 1) { const u = Math.max(lo, f0 * 1.08) + ((top - Math.max(lo, f0 * 1.08)) * k) / 40; pts.push([u, (u * f0) / (u - f0)]); } out.series.push({ name: '1/u + 1/v = 1/f with your f', points: pts, connect: true }); }
  }
  const bad = rows.filter((r) => r.truth.wrong?.length);
  if (bad.length) flags.add(`Row${bad.length > 1 ? 's' : ''} ${bad.map((r) => r.n).join(', ')}: what was written down about the image (${[...new Set(bad.flatMap((r) => r.truth.wrong))].join(', ')}) is not what the picture was. Look again, and compare the heights you measured.`);
  if (has('lit')) flags.add('Some readings were taken with the room lit: the picture is washed out, the focus is judged poorly and the outline is a guess.');
  if (has('draught')) flags.add('A draught was on for some readings: the flame flickers by a tenth of its height, and a height read from it scatters.');
  if (has('edge')) flags.add('Some distances were measured from the edge of a holder, not from its mark: every u and v is long by about the half-width of the holder.');
  if (has('unsharp')) flags.add('Some pictures were measured before they were sharp: move the card slowly through the best place and stop where the edges of the flame are thinnest.');
  if (has('clipped')) flags.add('On some readings part of the flame’s picture was off the edge of the card, so its height is short. Bring the flame, the lens and the card to one height.');
  if (has('off')) flags.add('On some readings the picture was well off the middle of the card: the flame, lens and card were not at one height, and the picture is then slightly distorted.');
  if (real.length < 4) flags.add(`Only ${real.length} real image${real.length === 1 ? '' : 's'} measured: take at least four, at different distances.`);
  const regions = new Set(real.map((r) => r.truth.region)); const want = ['beyond', 'twoF', 'between'].filter((k) => !regions.has(k));
  if (real.length >= 2 && want.length) flags.add(`No reading ${want.map((k) => REGIONS[k]).join(' or ')}. The nature of the image changes from one to the next: try each.`);
  if (!rows.some((r) => r.virtual)) flags.add('No reading inside the focus yet: the card stays blank there and the image is seen through the lens.');
  out.flags = [...flags];
  return out;
}
