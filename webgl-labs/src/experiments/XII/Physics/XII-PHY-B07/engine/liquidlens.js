/**
 * XII-PHY-B07 — a convex lens lying on a plane mirror under a needle, with a few drops of liquid between them. Pure: no React, no three, no clock.
 *
 * The lens is two real spherical faces of different radii, the mirror is flat, and the liquid fills the gap under the lower face out to where that
 * volume of drops reaches. The needle's tip sends light down through the lens (and the liquid where there is some), off the mirror and back; where the
 * returning light gathers is the image of the tip. Neither 1/F = 1/f₁ + 1/f₂ nor μ = 1 + R/|f₂| is used to place it: they are what the student is to
 * apply to the heights at which the tip and its image coincide, and the lens's thickness, the liquid that has not reached the rim and the spherical
 * aberration all show in those heights.
 *
 * Coordinates (cm): x grows DOWNWARD with the mirror's surface at x = 0, so a tip h above the mirror is at x = −h; y is sideways.
 */
import { sphere, face, trace, aim, bestPlane, coneSlope, at, N_RAYS } from '../../../../../shared/lensbench/trace.js';
import { parallaxOf } from '../../../../../shared/lensbench/auxlens.js';
import { EYE_SIGMA, HEAD, mean, sd } from '../../../../../shared/optics/optics.js';
import { radiusFrom, SURFACES } from '../../../../../shared/measure/spherometer.js';

/** The two lenses: what the label says, the glass's index, the aperture, and the radii of the two faces, which are not equal. */
export const LENSES = {
  L20: { id: 'L20', label: 'Lens 1', fLabel: 20, n: 1.517, ap: 2.8, faces: { a: 18.6, b: 22.4 } },
  L15: { id: 'L15', label: 'Lens 2', fLabel: 15, n: 1.52, ap: 2.6, faces: { a: 14.4, b: 16.9 } },
};
export const FACES = { a: 'A', b: 'B' };
/** The liquids. `evap`: how much of the drops the air takes between one reading and the next (cm³). */
export const LIQUIDS = {
  water: { id: 'water', label: 'Water', n: 1.333, evap: 0 },
  glycerine: { id: 'glycerine', label: 'Glycerine', n: 1.473, evap: 0 },
  kerosene: { id: 'kerosene', label: 'Kerosene', n: 1.44, evap: 0.02 },
  turpentine: { id: 'turpentine', label: 'Turpentine oil', n: 1.472, evap: 0.035 },
};
export const DROPS = 0.3;          // cm³ in one "few drops"
export const MAX_V = 4.5;          // cm³: as much as can be dropped on before it runs off the mirror
export const SEEN = 2.0;           // cm: the part of the lens the eye sees the image through
export const EDGE = 0.22;          // cm: the thickness of the rim of the lens
export const DRY_SHARE = 0.1;      // of the light: more than this through bare glass and there are two images to be seen

/** What the spherometer can stand on with each lens in hand: plane glass, or either face of the lens (radii in mm). */
const faceSurface = (L, f) => ({ id: `face${FACES[f]}`, label: `${L.label}, face ${FACES[f]} upward`, short: `face ${FACES[f]} of the lens`, R: L.faces[f] * 10, sign: 1, aspheric: 0, rim: L.ap * 10 });
export const SURFACES_OF = Object.fromEntries(Object.values(LENSES).map((L) => [L.id, { plane: SURFACES.plane, faceA: faceSurface(L, 'a'), faceB: faceSurface(L, 'b') }]));

export const sagOf = (R, r) => R - Math.sqrt(R * R - r * r);
export const thickness = (L) => sagOf(L.faces.a, L.ap) + sagOf(L.faces.b, L.ap) + EDGE;
export const upperFace = (down) => (down === 'a' ? 'b' : 'a');
/** The radius out to which V cm³ fill the gap under a face of radius R: the volume under a sphere of radius R over a disc of radius r is πr⁴/4R. */
export const wetRadius = (R, V, ap) => (V <= 0 ? 0 : Math.min(ap, ((4 * R * V) / Math.PI) ** 0.25));
export const fullVolume = (R, ap) => (Math.PI * ap ** 4) / (4 * R);
/** Liquid beyond what the gap holds runs out; a little stays under the middle and floats the lens up. */
export const liftOf = (L, down, V) => Math.min(0.2, Math.max(0, V - fullVolume(L.faces[down], L.ap) - DROPS) * 0.06);
/** The focal length of the glass lens as a thin lens, and of the water-filled pair, for the reveal. */
export const trueF1 = (L) => 1 / ((L.n - 1) * (1 / L.faces.a + 1 / L.faces.b));
export const trueF = (L, down, n) => 1 / (1 / trueF1(L) - (n - 1) / L.faces[down]);

/** The bench from its state: p = { lensId, down, lensOn, liquidId, V, needleH (tip above the mirror), tipY }. */
export function geom(p) {
  const L = LENSES[p.lensId]; const Lq = LIQUIDS[p.liquidId];
  const V = p.lensOn ? Math.max(0, p.V) : 0;
  const Rl = L.faces[p.down]; const Ru = L.faces[upperFace(p.down)];
  const t = thickness(L); const lift = liftOf(L, p.down, V); const top = t + lift;
  const rs = wetRadius(Rl, V, L.ap);
  return { L, Lq, V, Rl, Ru, t, lift, top: p.lensOn ? top : 0, rs, lensOn: p.lensOn, h: p.needleH, n: Lq.n, ap: L.ap, needle: { x: -p.needleH, y: p.tipY } };
}

const mirrorFace = (ap) => ({ ...face(0, -3 * ap, 0, 3 * ap, 1, 1), mirror: true });
/** The surfaces in the order the light meets them; `wet` says whether the bit of lower face it crosses is under the liquid. */
function sequence(g, wet) {
  if (!g.lensOn) return [mirrorFace(g.ap)];
  const nb = wet ? g.n : 1;
  const up = -g.top; const low = -g.lift - 1e-4;
  return [sphere(up, 0, g.Ru, g.ap, 1, g.L.n), sphere(low, 0, -g.Rl, g.ap, g.L.n, nb), mirrorFace(g.ap), sphere(low, 0, -g.Rl, g.ap, nb, g.L.n), sphere(up, 0, g.Ru, g.ap, g.L.n, 1)];
}

/** A fan of rays from the tip across the part of the lens the eye sees through (or, with the lens off, across the same width of mirror). */
export function fan(g, O = g.needle, n = N_RAYS) {
  const out = []; const span = Math.min(g.ap, SEEN); const plane = -g.top;
  for (let i = 0; i < n; i += 1) {
    const y = -span + (2 * span * (i + 0.5)) / n;
    const wet = g.lensOn && g.rs > 0 && Math.abs(y) <= g.rs;
    const t = trace(sequence(g, wet), aim(O.x, O.y, plane, y));
    if (t.ray) out.push({ ray: t.ray, w: Math.abs(y) + 1e-6, h: y, pts: t.pts, wet });
  }
  return out;
}

const focusOf = (g, b) => {
  const bp = g.lensOn && b.length >= 5 ? bestPlane(b, -(g.h + 45), -g.top - 0.25) : null;
  return bp && !bp.edge ? { x: bp.x, y: bp.y, rho: bp.rho } : null;
};
const weight = (b) => b.reduce((a, r) => a + r.w, 0);
/** With some of the lower face dry, which light the eye makes its image from, and which makes the second one. */
function families(g, b) {
  const wet = b.filter((r) => r.wet); const dry = b.filter((r) => !r.wet);
  if (!wet.length || !dry.length) return { main: b, other: null, share: 0 };
  const share = weight(dry) / weight(b);
  if (share <= DRY_SHARE) return { main: b, other: null, share };
  return share > 0.5 ? { main: dry, other: wet, share } : { main: wet, other: dry, share };
}

/** What the eye is shown. focus: the image of the tip; gap: how far the tip is above (+) or below (−) it; off: sideways; second: another image, if the liquid has not spread. */
/** The image the eye makes: from the larger family of light if it comes together above the lens, otherwise from the other one (when there are two). */
function seen(g) {
  const b = fan(g); const f = families(g, b);
  const first = focusOf(g, f.main); const second = f.other ? focusOf(g, f.other) : null;
  return first ? { rays: f.main, focus: first, second, key: 'main', share: f.share } : { rays: f.other ?? f.main, focus: second, second: null, key: 'other', share: f.share };
}

/** What the eye is shown. focus: the image of the tip; gap: how far the tip is above (+) or below (−) it; off: sideways; second: another image, if the liquid has not spread. */
export function view(g) {
  const s = seen(g); const focus = s.focus;
  if (!focus) return { real: false, focus: null, gap: null, off: 0, scale: -1, sigma: 1, sigmaBest: null, bright: 0, second: null, share: s.share };
  const b1 = fan(g, { x: g.needle.x, y: g.needle.y + 0.1 }); const f = families(g, b1); const f1 = focusOf(g, s.key === 'main' ? f.main : f.other ?? f.main);
  const scale = f1 ? (f1.y - focus.y) / 0.1 : -1;
  return {
    real: true, focus, gap: g.needle.x - focus.x, off: focus.y - g.needle.y, scale, sigma: Math.hypot(focus.rho / Math.SQRT2, EYE_SIGMA), sigmaBest: Math.hypot(focus.rho / Math.SQRT2, EYE_SIGMA),
    bright: s.rays.length / N_RAYS, second: s.second, share: s.share,
  };
}

/** The parallax test of the tip against the tip of its image, as at every needle stand. */
export function parallax(g, e = HEAD) {
  const s = seen(g); const focus = s.focus;
  if (!focus) return { real: false, shifts: [0, 0], seen: [false, false], e: 0 };
  return parallaxOf({ real: true, x: focus.x, y: focus.y, cone: coneSlope(s.rays) }, g.needle.x, g.needle.y, -1, e);
}

/** Paths of the light from the tip, out and back, for drawing. */
export function raysOf(g) {
  const paths = []; const xEnd = -(g.h + 5); const span = Math.min(g.ap, SEEN);
  for (const y of [0.85 * span, 0.4 * span, -0.85 * span]) {
    const wet = g.lensOn && g.rs > 0 && Math.abs(y) <= g.rs;
    const t = trace(sequence(g, wet), aim(g.needle.x, g.needle.y, -g.top, y));
    if (!t.ray) continue;
    paths.push({ kind: 'in', pts: t.pts });
    paths.push({ kind: 'out', pts: [t.pts.at(-1), [xEnd, at(t.ray, xEnd)]] });
  }
  return paths;
}

/* ── R of the faces, from the spherometer's notebook ─────────────────────────────────────────────── */
/** For each lens and face whose sagitta has been read: l (mean of the legs measured), h, R (cm) = l²/6h + h/2. */
export function radiiFromLog(log) {
  const by = {}; const out = {};
  for (const r of log.filter((x) => x.kind === 'contact' && (x.surface === 'faceA' || x.surface === 'faceB'))) (by[`${r.lensId}.${r.surface === 'faceA' ? 'a' : 'b'}`] ??= []).push(r);
  for (const [key, rows] of Object.entries(by)) {
    /* Reference and legs belong to the spherometer: only the ones taken with the same instrument count. */
    const inst = rows[rows.length - 1].instrument; const same = (kind) => log.filter((r) => r.kind === kind && r.instrument === inst);
    const refs = same('ref'); const legs = same('leg');
    if (!refs.length || !legs.length) continue;
    const ref = mean(refs.map((r) => r.observed)); const l = mean(legs.map((r) => r.length));
    const used = rows.filter((r) => r.instrument === inst);
    const h = mean(used.map((r) => Math.abs(r.observed - ref)));
    if (h > 0) out[key] = { R: radiusFrom(l, h).R / 10, h, l, n: used.length, lensId: used[0].lensId, face: key.slice(-1) };
  }
  return out;
}

/* ── The notebook ────────────────────────────────────────────────────────────────────────────────── */
const f2 = (x, dp = 2) => (x === null || x === undefined || !Number.isFinite(x) ? '—' : x.toFixed(dp));
const mid = (r, top, mirror) => ((r - top) + (r - mirror)) / 2;

/**
 * One line for each coincidence with liquid, built with the readings the notebook held just before it: the tip on the mirror, the tip on the top of this face-up lens, and
 * the coincidence with this lens and face and no liquid. Heights are taken as the sheet says: the mean of the distance from the top of the lens and from the mirror.
 */
export function rowsOf(log, radii = {}) {
  let mirror = null; const top = {}; const dry = {}; const rows = [];
  for (const e of log) {
    if (e.kind === 'mirror') { mirror = e; continue; }
    if (e.kind === 'top') { top[`${e.lensId}.${e.down}`] = e; continue; }
    if (e.kind !== 'coincide') continue;
    const key = `${e.lensId}.${e.down}`;
    if (e.V <= 0) { dry[key] = e; continue; }
    const t = top[key] ?? null; const d = dry[key] ?? null; const R = radii[key]?.R ?? null;
    const f1 = mirror && t && d ? mid(d.r, t.r, mirror.r) : null;
    const F = mirror && t ? mid(e.r, t.r, mirror.r) : null;
    const f2x = f1 && F && F > f1 ? (F * f1) / (f1 - F) : null;
    const mu = R && f2x ? 1 + R / Math.abs(f2x) : null;
    const flag = (k) => e.flags[k] || d?.flags[k];
    const notes = [
      mirror ? null : 'no reading with the tip on the mirror', t ? null : 'no reading with the tip on the top of the lens', d ? null : 'no reading with the lens alone', R ? null : `R of face ${FACES[e.down]} not measured`,
      e.flags.noImage ? 'no real image of the tip was found' : null, flag('parallax') ? 'parallax left: the tip was not at its image' : null, flag('side') ? 'the tip was not over the middle: the image was beside it' : null,
      flag('unseen') ? 'the eye was outside the beam' : null, e.flags.bare ? 'the drops had not spread over the lens: two images of the tip' : null, e.flags.spilt ? 'too much liquid: it ran out and floated the lens up' : null,
      f1 && F && F <= f1 ? 'F not longer than f₁: a liquid lens only weakens the pair' : null,
    ].filter(Boolean);
    const valid = Boolean(mirror && t && d && R && mu && !e.flags.noImage && !d.flags.noImage);
    rows.push({
      id: e.id, lensId: e.lensId, down: e.down, liquidId: e.liquidId, lens: LENSES[e.lensId].label, face: FACES[e.down], liquid: LIQUIDS[e.liquidId].label,
      zm: f2(mirror?.r), zt: f2(t?.r), ra: f2(d?.r), rl: f2(e.r), f1: f2(f1), F: f2(F), f2x: f2(f2x), R: f2(R), mu: valid ? f2(mu, 4) : '—',
      f1N: f1, FN: F, f2N: f2x, RN: R, muN: mu, valid, note: notes.join('; '), notes, nTrue: LIQUIDS[e.liquidId].n,
    });
  }
  rows.forEach((r, i) => { r.trial = i + 1; });
  return rows;
}

/** What the notebook comes to for one liquid: the means of f₁, F, f₂ and μ, and each μ by reading. */
export function analyse(log, liquidId, radii = {}) {
  const rows = rowsOf(log, radii).filter((r) => r.liquidId === liquidId); const good = rows.filter((r) => r.valid);
  const out = { n: rows.length, nGood: good.length, liquidId, summary: [], mu: null, muSd: null, spread: [], flags: [] };
  if (good.length) {
    const mus = good.map((r) => r.muN); out.mu = mean(mus); out.muSd = sd(mus);
    const lensIds = [...new Set(good.map((r) => r.lensId))]; const L = lensIds.length === 1 ? LENSES[lensIds[0]] : null;
    const err = good.length > 1 ? out.muSd / Math.sqrt(good.length) : 0;
    out.summary.push({ label: 'f₁, the lens alone (mean)', value: mean(good.map((r) => r.f1N)), unit: 'cm', dp: 2, key: 'f1', actual: L ? trueF1(L) : undefined });
    out.summary.push({ label: 'F, the lens with the liquid (mean)', value: mean(good.map((r) => r.FN)), unit: 'cm', dp: 2, key: 'F' });
    out.summary.push({ label: 'f₂, the liquid lens, from 1/F = 1/f₁ + 1/f₂', value: mean(good.map((r) => r.f2N)), unit: 'cm', dp: 1, key: 'f2' });
    out.summary.push({ label: 'Refractive index μ = 1 + R/|f₂|, the mean', value: out.mu, unit: '', dp: 3, err, key: 'mu', actual: LIQUIDS[liquidId].n });
    out.spread = [{ name: 'μ from each reading', points: good.map((r) => [r.trial, Number(r.muN.toFixed(4))]), connect: false }];
  }
  const count = (re) => rows.filter((r) => re.test(r.note)).length;
  const say = [
    [/tip on the mirror/, 'without a reading with the tip on the mirror'], [/top of the lens/, 'without a reading with the tip on the lens'], [/lens alone/, 'without a reading with the lens alone'],
    [/not measured/, 'with the radius of the face not measured'], [/no real image/, 'where no image of the tip was found'], [/parallax left/, 'with parallax left between the tip and its image'],
    [/not over the middle/, 'with the tip not over the middle of the lens'], [/two images/, 'with drops that had not spread (two images)'], [/ran out/, 'with too much liquid'], [/not longer/, 'where F came out no longer than f₁'],
  ];
  out.flags = [...say.map(([re, text]) => { const k = count(re); return k ? `${k} ${text}` : null; }), out.muSd !== null && out.mu && out.muSd / out.mu > 0.02 ? 'the values of μ differ by more than the readings can explain' : null].filter(Boolean);
  return out;
}
