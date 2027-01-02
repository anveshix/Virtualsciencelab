/**
 * pinbench — the pin method on a drawing board, for a prism (minimum deviation) and a parallel slab (lateral shift). Pure. Lengths cm, angles degrees unless noted.
 *
 * The glass is a real shape on the paper and the ray through it is traced by shared/lensbench/trace.js (Snell in vector form at each flat face): nothing here
 * knows δ = i + e − A or d = t sin(i − r)/cos r. Those are what the rays do, and verify.mjs checks the tracer against them independently.
 *
 * What the student handles is what a real student handles. Pins are stuck with a lateral scatter; the emergent pins are found by looking through the glass, with
 * an eye-position error and, in white light, a coloured fringe to judge; lines are ruled through the pin holes, so a direction is only as good as the two holes
 * are far apart; normals are set-square constructions; angles are read off a protractor to its least count, with a small unavoidable reading error.
 */
import { face, trace } from '../lensbench/trace.js';

export const DEG = Math.PI / 180;
export const GLASSES = {
  crown: { label: 'Crown glass', nD: 1.5168, B: 0.00424, wedge: 0.08 },  // wedge: how far the faces of a slab are out of parallel, degrees
  flint: { label: 'Flint glass', nD: 1.62, B: 0.01, wedge: 0.12 },
  dense: { label: 'Dense flint glass', nD: 1.72, B: 0.016, wedge: 0.16 },
  perspex: { label: 'Perspex', nD: 1.49, B: 0.0055, wedge: 2.4 },                // a cheap moulded block: the emergent ray is turned by (n − 1)·wedge
};
export const SOURCES = {
  sodium: { label: 'Sodium lamp', nm: 589, white: false }, red: { label: 'Red filter', nm: 656, white: false },
  violet: { label: 'Violet filter', nm: 405, white: false }, white: { label: 'White light', nm: 550, white: true },
};
/** Cauchy's two-term law, fixed at the sodium D line: n(λ) = n_D + B (1/λ² − 1/λ_D²), λ in micrometres. */
export const indexAt = (glass, nm) => GLASSES[glass].nD + GLASSES[glass].B * (1e6 / (nm * nm) - 1e6 / (589 * 589));
export const indexOf = (glass, source) => indexAt(glass, SOURCES[source].nm);

/* What the bench itself does to a reading. */
export const SIGMA = { place: 0.025, align: 0.04, corner: 0.03, square: 0.1, angle: 0.2, rule: 0.2, eyeDeg: 0.45, eyeRead: 0.3 };
export const NEAR = 2.5;                                                // cm from the glass to the nearer pin of each pair

export const PRISMS = {
  crown60: { label: 'Crown glass, A = 60°', glass: 'crown', A: 60, trueA: 60.35, side: 7 },
  crown45: { label: 'Crown glass, A = 45°', glass: 'crown', A: 45, trueA: 44.8, side: 7 },
  flint60: { label: 'Flint glass, A = 60°', glass: 'flint', A: 60, trueA: 59.7, side: 7 },
  perspex60: { label: 'Perspex, A = 60°', glass: 'perspex', A: 60, trueA: 60.5, side: 7 },
};
export const SLAB_W = 9;                                                // cm: the slab's long dimension (the faces are this tall on the paper)
export const SLAB_T = { 1.5: 1.5, 3: 3, 4.5: 4.5 };
const TRUE_T = { 1.5: 1.53, 3: 3.02, 4.5: 4.47 };                      // what the calipers would say: never quite the label

const unit = ([x, y]) => { const n = Math.hypot(x, y) || 1; return [x / n, y / n]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b, k = 1) => [a[0] + k * b[0], a[1] + k * b[1]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const rot = ([x, y], deg) => { const c = Math.cos(deg * DEG); const s = Math.sin(deg * DEG); return [x * c - y * s, x * s + y * c]; };
const perp = ([x, y]) => [-y, x];
const angleOf = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(unit(a), unit(b))))) / DEG;
/** Where line (p, d) meets line (q, e). */
const meet = (p, d, q, e) => { const t = cross(sub(q, p), e) / cross(d, e); return add(p, d, t); };

/** The glass as it lies on the paper: faces (as tracer surfaces), the outline corners, the entry point and the normals. */
export function shape(kind, key, n, thickKey = 3) {
  if (kind === 'prism') {
    const p = PRISMS[key]; const A = p.trueA * DEG; const L = p.side; const s = L * Math.sin(A / 2); const H = L * Math.cos(A / 2);
    const T = [0, H / 2]; const BL = [-s, -H / 2]; const BR = [s, -H / 2];
    const entry = [(BL[0] + T[0]) / 2, (BL[1] + T[1]) / 2];
    const n1 = [-Math.cos(A / 2), Math.sin(A / 2)];                      // outward normal of the left face
    const n2 = [Math.cos(A / 2), Math.sin(A / 2)];                       // outward normal of the right face
    return { kind, corners: [BL, T, BR], faces: [face(BL[0], BL[1], T[0], T[1], 1, n), face(T[0], T[1], BR[0], BR[1], n, 1)], entry, n1, n2, trueA: p.trueA };
  }
  const t = TRUE_T[thickKey]; const w = GLASSES[key].wedge * DEG; const h = SLAB_W / 2;
  const x1 = -t / 2; const x2 = t / 2;
  const top2 = [x2 + h * Math.tan(w), h]; const bot2 = [x2 - h * Math.tan(w), -h];                // the second face is a hair out of parallel
  return {
    kind, corners: [[x1, -h], [x1, h], top2, bot2], faces: [face(x1, -h, x1, h, 1, n), face(bot2[0], bot2[1], top2[0], top2[1], n, 1)],
    entry: [x1, -1], n1: [-1, 0], n2: unit([h * 2, -(top2[0] - bot2[0])]), thickness: t,
  };
}

/** The direction a student aims the incident ray in, for an angle of incidence i on the first face. */
export function incidentDir(g, i) {
  // rotate the inward normal (−n1) by +i: the incident ray lies on the apex side of the normal, as in every textbook figure
  return rot([-g.n1[0], -g.n1[1]], i);
}

/** Stick the incident pins on the line through the entry point at i, each with a small scatter: the line they really define is what the glass sees. */
export function stickIncident(g, i, gap, gauss) {
  const d = incidentDir(g, i); const n = perp(d);
  const mk = (back) => add(add(g.entry, d, -back), n, SIGMA.place * gauss());
  const p1 = mk(NEAR + gap); const p2 = mk(NEAR);
  return { p1, p2 };
}

/** The ray from P1 through P2 into the glass: its path and emergent ray (null if it is totally reflected or misses). */
export function passThrough(g, pins, n) {
  const d = unit(sub(pins.p2, pins.p1));
  const faces = g.faces.map((f, k) => ({ ...f, n1: k === 0 ? 1 : n, n2: k === 0 ? n : 1 }));
  const r = trace(faces, { px: pins.p1[0], py: pins.p1[1], dx: d[0], dy: d[1] });
  return { ...r, dIn: d, faces };
}

/** Half-width (in degrees) of the coloured fringe the emergent ray spreads into in white light. */
export function fringeWidth(g, pins, glass) {
  const at = (nm) => { const r = passThrough(g, pins, indexAt(glass, nm)); return r.ray ? Math.atan2(r.ray.dy, r.ray.dx) / DEG : null; };
  const a = at(400); const b = at(700);
  return a === null || b === null ? 0 : Math.abs(a - b);
}

/**
 * Look through the glass and stick P3, P4 in line with the images of P1, P2. `eye` is −1, 0 or +1 (which side of the line of sight the eye is), `fringe` the
 * width in degrees of the coloured fringe (0 for one colour). Returns the two pins.
 */
export function stickEmergent(ray, exit, gap, eye, fringe, gauss) {
  const d0 = [ray.dx, ray.dy];
  const turn = eye * SIGMA.eyeDeg + 0.25 * fringe * gauss();             // an eye off the line tips the judged line; a fringe is judged by its middle
  const d = rot(d0, turn); const n = perp(d);
  const mk = (out) => add(add(exit, d, out), n, SIGMA.align * gauss());
  return { p3: mk(NEAR), p4: mk(NEAR + gap) };
}

/** The outline as drawn with a pencil round the glass: corner marks with a little scatter. */
export const drawOutline = (g, gauss) => g.corners.map(([x, y]) => [x + SIGMA.corner * gauss(), y + SIGMA.corner * gauss()]);

/** Every line on the finished sheet, built only from the marks on it (pin holes, pencilled corners) and the set-square normals. */
export function joinLines(g, outline, pins, gauss) {
  const dIn = unit(sub(pins.p2, pins.p1)); const dOut = unit(sub(pins.p4, pins.p3));
  let face1; let face2; let apex = null;
  if (g.kind === 'prism') {
    const [BL, T, BR] = outline; face1 = [BL, T]; face2 = [T, BR]; apex = T;
  } else { face1 = [outline[0], outline[1]]; face2 = [outline[3], outline[2]]; }
  const dir = (f) => unit(sub(f[1], f[0]));
  const entry = meet(pins.p2, dIn, face1[0], dir(face1)); const exit = meet(pins.p3, dOut, face2[0], dir(face2));
  const out1 = (f, inward) => { const u = dir(f); let nrm = perp(u); if (dot(nrm, inward) < 0) nrm = [-nrm[0], -nrm[1]]; return rot(nrm, SIGMA.square * gauss()); };
  // the outward normal of each face as constructed: pointing away from the centre of the outline
  const centre = outline.reduce((a, c) => [a[0] + c[0] / outline.length, a[1] + c[1] / outline.length], [0, 0]);
  const n1 = out1(face1, sub(face1[0], centre)); const n2 = out1(face2, sub(face2[0], centre));
  return { dIn, dOut, entry, exit, face1, face2, apex, n1, n2, refracted: unit(sub(exit, entry)) };
}

/** The true number a student is trying to read for each pair; null if the sheet does not show it yet. */
export function trueReading(what, L) {
  const inward = L.n1 ? [-L.n1[0], -L.n1[1]] : null;                     // the sheet before the normals are drawn has none
  switch (what) {
    case 'i': return angleOf(L.dIn, inward);
    case 'e': return angleOf(L.dOut, L.n2);
    case 'delta': return angleOf(L.dIn, L.dOut);
    case 'A': return L.apex ? angleOf(sub(L.face1[0], L.apex), sub(L.face2[1], L.apex)) : null;
    case 'r': return angleOf(L.refracted, inward);
    case 'par': return angleOf(L.dIn, L.dOut);
    case 'shift': return Math.abs(cross(sub(L.exit, L.entry), L.dIn)) * 10;          // mm: from the exit point to the extended incident ray
    case 'along': { const p = meet(L.entry, L.dIn, L.face2[0], unit(sub(L.face2[1], L.face2[0]))); return Math.hypot(...sub(L.exit, p)) * 10; }
    default: return null;
  }
}
export const isRuler = (what) => what === 'shift' || what === 'along';
export const LABEL = { i: 'angle of incidence i', e: 'angle of emergence e', delta: 'deviation δ', A: 'refracting angle A', r: 'angle of refraction r', par: 'angle between the two rays', shift: 'lateral shift, at right angles to the rays', along: 'shift measured along the face' };
export const round = (v, step) => +(Math.round(v / step) * step).toFixed(3);

/** What the student writes: the true value, a reading error, the eye's parallax, rounded to the least count. */
export function readOff(what, L, lc, eye, gauss) {
  const t = trueReading(what, L);
  if (t === null) return null;
  const ruler = isRuler(what);
  const sigma = ruler ? SIGMA.rule : SIGMA.angle;
  const parallax = ({ left: -1, right: 1 })[eye] ? ({ left: -1, right: 1 })[eye] * SIGMA.eyeRead * (ruler ? 1 : 1) : 0;
  const v = round(t + sigma * gauss() + parallax, lc);
  return Math.max(0, v);
}

/* ────────────────────────────── analysis ────────────────────────────── */
const num = (v) => typeof v === 'number' && Number.isFinite(v);
const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);

/** Least squares a x² + b x + c through the points, or null. */
export function quadratic(pts) {
  if (pts.length < 3) return null;
  const n = pts.length; let sx = 0; let sx2 = 0; let sx3 = 0; let sx4 = 0; let sy = 0; let sxy = 0; let sx2y = 0;
  for (const [x, y] of pts) { sx += x; sx2 += x * x; sx3 += x ** 3; sx4 += x ** 4; sy += y; sxy += x * y; sx2y += x * x * y; }
  const M = [[sx4, sx3, sx2, sx2y], [sx3, sx2, sx, sxy], [sx2, sx, n, sy]];
  for (let c = 0; c < 3; c += 1) {
    let p = c; for (let r = c + 1; r < 3; r += 1) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    if (Math.abs(M[c][c]) < 1e-12) return null;
    for (let r = 0; r < 3; r += 1) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k < 4; k += 1) M[r][k] -= f * M[c][k]; }
  }
  return { a: M[0][3] / M[0][0], b: M[1][3] / M[1][1], c: M[2][3] / M[2][2] };
}

const FLAGS = {
  close: 'Pins only a few centimetres apart: the line through them is uncertain by a degree or more. Put them as far apart as the sheet allows.',
  eye: 'The pins were lined up with the eye off to one side: that tips every emergent line the same way.',
  white: 'In white light the emergent ray is a coloured fringe, so the pins are aligned to its middle and every angle is less sharp. A sodium lamp or a filter gives a sharp line.',
  along: 'The shift was measured along the face of the slab instead of at right angles to the rays: it comes out too long by 1/cos i.',
};

export function analysePrism(rows) {
  const data = rows.filter((r) => r.what === 'deviation' && num(r.i) && num(r.delta));
  const aRows = rows.filter((r) => r.what === 'A' && num(r.A));
  const out = { n: data.length, aN: aRows.length, A: null, mu: NaN, deltaMin: NaN, iMin: NaN, low: null, flags: [], series: [] };
  if (!rows.length) return out;
  const nominal = rows.find((r) => num(r.nominalA))?.nominalA ?? 60;
  out.A = aRows.length ? mean(aRows.map((r) => r.A)) : nominal;
  const flags = new Set();
  const has = (f) => rows.some((r) => r.truth?.[f]);
  for (const f of ['close', 'eye', 'white']) if (has(f)) flags.add(FLAGS[f]);
  if (new Set(rows.map((r) => r.set)).size > 1) flags.add('Readings from different prisms or light sources are mixed together.');
  if (!aRows.length && data.length) flags.add(`The refracting angle A was assumed to be ${nominal}°, not measured: prisms are never exactly what they are marked. Measure it on the outline.`);
  if (data.length) {
    const pts = data.map((r) => [r.i, r.delta]).sort((a, b) => a[0] - b[0]);
    const lo = pts.reduce((k, p, j) => (p[1] < pts[k][1] ? j : k), 0); const x0 = pts[lo][0];
    const near = pts.filter((p) => Math.abs(p[0] - x0) <= 15);
    const q = near.length >= 3 ? quadratic(near.map(([x, y]) => [x - x0, y])) : null;
    const first = pts[0][0]; const last = pts[pts.length - 1][0];
    const vertex = q && q.a > 0 ? x0 - q.b / (2 * q.a) : null;
    let im = x0; let dm = pts[lo][1];
    if (vertex !== null && vertex >= first && vertex <= last) { im = vertex; dm = q.c - (q.b * q.b) / (4 * q.a); }
    out.iMin = im; out.deltaMin = dm;
    out.mu = Math.sin(((out.A + dm) / 2) * DEG) / Math.sin((out.A / 2) * DEG);
    out.low = data.reduce((b, r) => (r.delta < b.delta ? r : b), data[0]);
    const bracketed = vertex !== null && vertex >= first + 1 && vertex <= last - 1 && pts.filter((p) => p[0] < vertex - 1).length >= 2 && pts.filter((p) => p[0] > vertex + 1).length >= 2;
    if (data.length < 7) flags.add(`Only ${data.length} deviation readings: take at least seven, several of them close to the minimum.`);
    if (!bracketed) flags.add('The minimum is not bracketed: the curve has not been followed down to its lowest point and up the other side. Take readings on both sides of it.');
    else if (pts.filter((p) => Math.abs(p[0] - im) <= 10).length < 4) flags.add('Too few readings near the minimum: its position and depth are poorly fixed.');
    const curve = [];
    if (q && q.a > 0) for (let x = -15; x <= 15.01; x += 1.5) curve.push([x0 + x, q.a * x * x + q.b * x + q.c]);
    out.series = [{ name: 'deviation against incidence', points: pts }, ...(curve.length ? [{ name: 'parabola through the lowest readings', points: curve, connect: true }] : [])];
  }
  out.flags = [...flags];
  return out;
}

export function analyseSlab(rows) {
  const data = rows.filter((r) => num(r.i) && num(r.r) && num(r.shift) && r.i >= 5);
  const out = { n: data.length, mu: NaN, sd: NaN, spread: 0, residual: NaN, flags: [], series: [] };
  if (!rows.length) return out;
  const flags = new Set();
  const has = (f) => rows.some((r) => r.truth?.[f]);
  for (const f of ['close', 'eye', 'along']) if (has(f)) flags.add(FLAGS[f]);
  if (new Set(rows.map((r) => r.set)).size > 1) flags.add('Readings from different slabs are mixed together.');
  if (data.length) {
    const si = data.map((r) => Math.sin(r.i * DEG)); const sr = data.map((r) => Math.sin(r.r * DEG));
    out.mu = si.reduce((a, s, k) => a + s * sr[k], 0) / sr.reduce((a, s) => a + s * s, 0);
    const each = data.map((r, k) => si[k] / sr[k]);
    out.sd = Math.sqrt(each.reduce((a, m) => a + (m - mean(each)) ** 2, 0) / Math.max(1, each.length - 1));
    const is = data.map((r) => r.i);
    out.spread = Math.max(...is) - Math.min(...is);
    const predict = (i, mu, t) => { const r = Math.asin(Math.sin(i * DEG) / mu); return (t * 10 * Math.sin(i * DEG - r)) / Math.cos(r); };
    out.residual = Math.sqrt(mean(data.map((r) => (r.shift - predict(r.i, out.mu, r.thick)) ** 2)));
    const sorted = [...data].sort((a, b) => a.i - b.i);
    const curve = []; for (let i = 5; i <= 80; i += 5) curve.push([i, predict(i, out.mu, data[0].thick)]);
    out.series = [{ name: 'shift measured (mm)', points: sorted.map((r) => [r.i, r.shift]) }, { name: 'shift worked out from your μ', points: curve, connect: true }];
    if (data.length < 4) flags.add(`Only ${data.length} usable readings: take at least four at widely different angles.`);
    else if (out.spread < 30) flags.add('The angles of incidence span too little of the range: spread them out between about 15° and 75°.');
  }
  const pars = rows.filter((r) => num(r.par)).map((r) => r.par);
  if (pars.length >= 3 && mean(pars) > 0.9) flags.add('The emergent ray is not quite parallel to the incident one: the faces of the slab are not accurately parallel.');
  out.flags = [...flags];
  return out;
}
