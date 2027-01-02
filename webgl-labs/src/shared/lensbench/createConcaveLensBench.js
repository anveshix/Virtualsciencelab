/**
 * createConcaveLensBench — the store of the concave-lens lab. A convex lens L1 forms a real image I₁ of the lamp; the student notes where it is (on the
 * card or by the pin), puts the concave lens L2 between L1 and I₁, and finds the new image I₂ by moving the card. The state is the bench as it stands: the
 * four uprights at their marks, the heights, the needle, which of the two lenses is on the shelf, the mask on L1, and where I₁ was noted. What the
 * picture shows follows from tracing the lamp's light through the glass (concavelens.js) and is recomputed whenever the state changes. What the student
 * keeps is what they read and note: u = I₁ − L2 and v = I₂ − L2 are their own scale readings with the one index correction (L2's upright against the
 * card's), and f = uv/(u − v) is worked out from those; the true values wait behind "Show the true values".
 */
import { create } from 'zustand';
import { mulberry32, linearFit, gaussian } from '../numerics.js';
import { NEEDLE, TOUCH_SIGMA, CARD, readScale, mean, sd } from '../optics/optics.js';
import { SOFT, BLURRED, PIN_OFF, corrections, SEED } from '../optics/createOpticalBench.js';
import { CONVEXES, CONCAVES, APERTURES, makeBench, geom as geomOf, view, parallax, raysOf, imageOne } from './concavelens.js';

const r2 = (x) => Number(x.toFixed(2)); const r3 = (x) => Number(x.toFixed(3)); const r4 = (x) => Number(x.toFixed(4));
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const f2 = (x, dp = 2) => (x === null || x === undefined || !Number.isFinite(x) ? '—' : x.toFixed(dp));
const NO_PIN = Object.freeze({ real: false, shifts: [0, 0], seen: [false, false] });
const GAP_L1 = 4; const GAP_SCR = 3;                           // the carriages are this wide: the lens upright stops this far from its neighbour
const RANGE = {                                                // how far each upright can go, from where the others stand
  objectX: (s) => [3, s.lensX - 5],
  lensX: (s) => [s.objectX + 5, (s.lens2On === 'in' ? s.lens2X - GAP_L1 : s.screenX - GAP_SCR)],
  lens2X: (s) => [s.lensX + GAP_L1, s.needle ? 99 - NEEDLE - s.d.lens2 + s.d.scr : s.screenX - GAP_SCR],        // with the needle the card rides along: only the end of the rail stops it
  screenX: (s) => [(s.lens2On === 'in' ? s.lens2X : s.lensX) + GAP_SCR, 99],
};
const ABUT = { objectX: ['the end of the rail', 'the convex-lens upright'], lensX: ['the lamp upright', 'the next upright'], lens2X: ['the convex-lens upright', 'the screen upright'], screenX: ['the next upright', 'the end of the rail'] };
const HELD = { screenX: 'v' };                                 // the needle holds the screen upright to the concave lens's

/* ── The notebook ────────────────────────────────────────────────────────────────────────────────────────────────── */

/** The table: each reading with u and v made from the student's own marks and the one index correction, and what is wrong with it. */
export function rowsOf(log) {
  const c = corrections(log); const e = c.ev ?? 0; const count = {};
  return log.filter((r) => r.kind === 'reading').map((r) => {
    const u = r.rs1 - r.rm + e; const v = r.rs2 - r.rm + e; const f = (u * v) / (u - v);
    const valid = !r.flags.noImage && u > 0 && v > u && Number.isFinite(f);
    const notes = [
      r.flags.noImage ? (r.flags.beyond ? 'no real image: the concave lens was past I₁, where it only spreads the light further' : 'no real image: u is not less than |f|') : null,
      r.flags.noImage ? null : (u <= 0 ? 'the concave lens was past I₁ by the marks' : v <= u ? 'v is not greater than u: a concave lens always sends the image farther on' : null),
      r.flags.stale ? 'the lamp, the convex lens or its mask was moved after I₁ was noted: I₁ is not where it was' : null,
      r.method === 'card' && r.flags.sharp === 'blurred' ? 'image blurred' : null,
      r.method === 'card' && r.flags.sharp === 'soft' ? (r.flags.limit ? 'image soft: the lenses cannot do better here (aberration)' : 'image soft') : null,
      r.method === 'card' && r.flags.offCard ? 'image off the card' : null,
      r.method === 'pin' && r.flags.unseen ? 'eye outside the beam: parallax could not be judged' : null,
      r.method === 'pin' && r.flags.pinOff ? 'pin not at the image: parallax' : null,
      r.flags.heights ? 'the lenses are not at the lamp’s height' : null,
      c.ev === null ? 'no index correction' : null,
      valid && v < 1.4 * u ? 'u is small: v hardly more than u, so f is very sensitive to each mark' : null,
      valid && v > 4 * u ? 'u is near |f|: v is large and badly defined' : null,
    ].filter(Boolean);
    return {
      id: r.id, trial: (count[r.concave] = (count[r.concave] ?? 0) + 1), concave: r.concave, method: r.method, s1: f2(r.rs1), s2: f2(r.rs2), lens2: f2(r.rm),
      u: f2(u), v: f2(v), uN: u, vN: v, invU: valid ? f2(1 / u, 4) : '—', invV: valid ? f2(1 / v, 4) : '—', f: valid ? f2(f) : '—', P: valid ? f2(100 / f, 2) : '—',
      invUN: 1 / u, invVN: 1 / v, fN: f, valid, note: notes.join('; '), notes, fTrue: r.fTrue, uTrue: r.uTrue, vTrue: r.vTrue,
    };
  });
}

/** What the notebook comes to for one concave lens: f from the rows, its power, and the 1/v–1/u graph (slope +1, intercept 1/f). */
export function analyse(log, forLens) {
  const c = corrections(log); const all = rowsOf(log);
  const item = forLens ?? all.at(-1)?.concave ?? null;
  const rows = all.filter((r) => r.concave === item); const good = rows.filter((r) => r.valid);
  const out = { ...c, n: rows.length, nGood: good.length, concave: item, summary: [], fMean: null, fSd: null, fGraph: null, slope: null, power: null, graph: [], spread: [], uv: [], uvGraph: [], flags: [], notes: {}, line: null };
  const truth = rows.at(-1)?.fTrue ?? null;
  if (c.ev !== null) out.summary.push({ label: 'Index correction (concave lens against the card)', value: c.ev, unit: 'cm', dp: 2, n: c.nv, key: 'ev', actual: log.findLast((r) => r.kind === 'index')?.eTrue });
  if (good.length) {
    const fs = good.map((r) => r.fN);
    out.fMean = mean(fs); out.fSd = sd(fs); out.power = 100 / out.fMean;
    out.summary.push({ label: 'Focal length f of the concave lens, mean of uv/(u − v)', value: out.fMean, unit: 'cm', dp: 2, err: good.length > 1 ? out.fSd / Math.sqrt(good.length) : 0, actual: truth, n: good.length, key: 'fMean' });
    out.summary.push({ label: 'Power P = 100/f', value: out.power, unit: 'D', dp: 2, actual: truth === null ? null : 100 / truth, key: 'power' });
  }
  if (good.length >= 3) {
    const fit = linearFit(good.map((r) => [r.invUN, r.invVN]));
    out.slope = fit.slope; out.fGraph = 1 / fit.intercept;
    const xs = good.map((r) => r.invUN); const lo = Math.min(...xs, 0); const hi = Math.max(...xs);
    out.line = [[lo, fit.slope * lo + fit.intercept], [hi, fit.slope * hi + fit.intercept]];
    out.summary.push({ label: 'Slope of the 1/v against 1/u graph (it should be +1)', value: fit.slope, unit: '', dp: 3, err: fit.seSlope, actual: 1, key: 'slope' });
    out.summary.push({ label: 'Focal length f from the intercept of that graph (1/f)', value: out.fGraph, unit: 'cm', dp: 2, actual: truth, n: good.length, key: 'fGraph' });
  }
  out.graph = good.length ? [{ name: '1/v against 1/u', points: good.map((r) => [r4(r.invUN), r4(r.invVN)]), line: out.line ? out.line.map((p) => [r4(p[0]), r4(p[1])]) : undefined }] : [];
  out.spread = good.length ? [{ name: 'f from each reading / cm', points: good.map((r) => [r.trial, r3(r.fN)]), connect: false }] : [];
  if (good.length) {                                                                // v against u: the points, the curve v = u|f|/(|f| − u) for the f the readings give (dashed), and the line v = u that it never reaches
    out.uv = good.map((r) => [r2(r.uN), r2(r.vN)]).sort((a, b) => a[0] - b[0]);
    const fa = Math.abs(out.fGraph ?? out.fMean); const vmax = Math.max(...out.uv.map((p) => p[1])); const top = Math.max(vmax, ...out.uv.map((p) => p[0])) * 1.05;
    if (Number.isFinite(fa) && fa > 1) {
      const cap = 1.25 * vmax; const uMax = Math.min(0.97 * fa, (cap * fa) / (fa + cap));
      const curve = Array.from({ length: 25 }, (_, i) => { const u = (uMax * i) / 24; return [r2(u), r2((u * fa) / (fa - u))]; });
      out.uvGraph = [{ name: 'v against u', points: out.uv, connect: true, line: curve }, { name: 'v = u', points: [], line: [[0, 0], [r2(top), r2(top)]] }];
    } else out.uvGraph = [{ name: 'v against u', points: out.uv, connect: true }];
  }
  const count = (re) => rows.filter((r) => re.test(r.note)).length;
  const n = { noIndex: count(/no index correction/), noImage: rows.filter((r) => !r.valid).length, stale: count(/after I₁ was noted/), blurred: count(/blurred|image soft/), heights: count(/not at the lamp/), small: count(/u is small/), near: count(/near \|f\|/), parallax: count(/parallax/) };
  out.notes = n;
  out.flags = [
    n.noIndex ? `${n.noIndex} without the index correction` : null, n.noImage ? `${n.noImage} with no usable image (not counted)` : null,
    n.stale ? `${n.stale} taken after the lamp or the convex lens had been moved since I₁ was noted` : null, n.blurred ? `${n.blurred} with a soft or blurred image` : null,
    n.heights ? `${n.heights} with the lenses off the lamp’s height` : null, n.small ? `${n.small} with u small, where f is very sensitive` : null,
    n.near ? `${n.near} with u near |f|, where the image is far and hard to place` : null, n.parallax ? `${n.parallax} with parallax left in the pin` : null,
    out.fSd !== null && out.fMean && Math.abs(out.fSd / out.fMean) > 0.08 ? 'the values of f differ by more than the readings can explain' : null,
  ].filter(Boolean);
  return out;
}

/* ── The bench ───────────────────────────────────────────────────────────────────────────────────────────────────── */

export function createConcaveLensBench() {
  const parts = (s) => ({ convexId: s.convexId, concaveId: s.concaveId, semi: APERTURES[s.aperture].semi, d: s.d, lensX: s.lensX, lens2X: s.lens2X, lens2On: s.lens2On, objectX: s.objectX, screenX: s.screenX, lensY: s.lensY, lens2Y: s.lens2Y, screenY: s.screenY });
  const geom = (s) => geomOf(parts(s));
  const sigOf = (s) => [s.objectX, s.lensX, s.lensY, s.convexId, s.aperture].join('|');       // everything I₁ depends on: if it changes, I₁ must be found again
  const derive = (s) => { const g = geom(s); return { vw: view(g), pin: s.screenKind === 'pin' ? parallax(g) : NO_PIN, rays: s.showRays ? raysOf(g) : null, i1Stale: Boolean(s.i1) && s.i1.sig !== sigOf(s) }; };
  const INITIAL = (rng) => {
    const b = makeBench(rng);
    return {
      convexId: 'A', concaveId: 'D', aperture: 'medium', lens2On: 'out', object: 'lamp', screenKind: 'card', showRays: false,
      objectX: 6, lensX: 34, lens2X: 60, screenX: 84, lensY: b.lensY, lens2Y: b.lens2Y, screenY: b.screenY, d: b.d,
      needle: null, stash: null, i1: null, message: null, acts: 0, revealed: false,
    };
  };

  let rng = mulberry32(SEED + 4);
  return create((set, get) => {
    const upd = (fn) => set((s) => {
      const patch = fn(s) ?? {}; const { message, ...rest } = patch;
      const next = { ...s, ...rest };
      return { ...rest, ...derive(next), acts: s.acts + 1, message: message ? { ...message, at: s.acts + 1 } : null };
    });
    const release = (s) => (s.stash ? { ...s.stash, needle: null, stash: null } : { needle: null, stash: null });
    const follow = (s, p) => {                                                  // after a move: the card rides with the concave lens while the needle holds them
      const q = { ...s, ...p };
      return q.needle ? { ...p, screenX: q.lens2X + q.d.lens2 + NEEDLE - q.d.scr } : p;
    };
    const locked = { key: 'locked', tone: 'info', title: 'The knitting needle holds the card', detail: 'It is in place between the concave lens and the card, for the index correction. Take the needle away to move the card.' };
    const move = (which, x) => upd((s) => {
      if (HELD[which] && s.needle === HELD[which]) return { message: locked };
      const [lo, hi] = RANGE[which](s); const want = Number(x); const got = clamp(want, lo, Math.max(lo, hi));
      const patch = follow(s, { [which]: Number(got.toFixed(3)) });
      if (Math.abs(got - want) < 1e-6) return patch;
      const [below, above] = ABUT[which];
      return { ...patch, message: { key: 'blocked', tone: 'info', title: `The upright is against ${want < lo ? below : above}`, detail: 'Two carriages cannot pass each other on the rail: move the other one first.' } };
    });
    const nextId = (s) => `${s.log.length}`;
    const book = (log, item) => ({ rows: rowsOf(log).filter((r) => r.concave === item), analysis: analyse(log, item) });
    const addRow = (s, row) => { const log = [...s.log, { id: nextId(s), ...row }]; return { log, ...book(log, row.concave ?? s.concaveId) }; };

    const init = INITIAL(rng);
    return {
      ...init, ...derive(init), log: [], rows: [], analysis: analyse([], undefined), bench: 0,
      tick: () => {},
      setConvex: (id) => upd(() => ({ convexId: id, message: { key: 'convex', tone: 'info', title: `${CONVEXES[id].label} is on the convex-lens upright`, detail: 'Its image I₁ is somewhere else now: find it again and note it.' } })),
      setConcave: (id) => upd((s) => ({ concaveId: id, ...book(s.log, id), message: { key: 'concave', tone: 'info', title: `${CONCAVES[id].label} is the concave lens`, detail: 'Its focal length is the thing to find; the three are not alike.' } })),
      setAperture: (a) => upd(() => ({ aperture: a })),
      setScreenKind: (k) => upd(() => ({ screenKind: k })),
      setShowRays: (v) => upd(() => ({ showRays: v === true || v === 'on' })),
      setObjectX: (x) => move('objectX', x), setLensX: (x) => move('lensX', x), setLens2X: (x) => move('lens2X', x), setScreenX: (x) => move('screenX', x),
      nudge: (which, dx) => { const s = get(); move(`${which}X`, s[`${which}X`] + dx); },
      setLensY: (y) => upd(() => ({ lensY: Number(clamp(Number(y), -2.5, 2.5).toFixed(3)) })),
      setLens2Y: (y) => upd(() => ({ lens2Y: Number(clamp(Number(y), -2.5, 2.5).toFixed(3)) })),
      setScreenY: (y) => upd(() => ({ screenY: Number(clamp(Number(y), -2.5, 2.5).toFixed(3)) })),

      /** Put the concave lens on the bench between the convex lens and the card, or take it away again. */
      setLens2On: (on) => upd((s) => {
        if (on === 'out') return { lens2On: 'out', ...(s.needle ? release(s) : {}) };
        const q = { ...s, lens2On: 'in' }; const [lo, hi] = RANGE.lens2X(q);
        if (hi < lo) return { message: { key: 'no-room', tone: 'warn', title: 'No room for the concave lens', detail: 'The card is too near the convex lens to put another upright between them. Move the card away first.' } };
        return { lens2On: 'in', lens2X: Number(clamp(s.lens2X, lo, hi).toFixed(3)), message: { key: 'lens2-in', tone: 'info', title: 'The concave lens is on its upright', detail: 'Between the convex lens and I₁. The picture on the card is no longer sharp: slide the card back until it is.' } };
      }),
      /** The knitting needle between the concave lens and the card: the gap between their planes is exactly 20.0 cm. */
      setNeedle: (w) => upd((s) => {
        const rel = release(s); if (w === 'off') return rel;
        if (s.lens2On !== 'in') return { message: { key: 'needle-out', tone: 'warn', title: 'The concave lens is not on the bench', detail: 'The needle goes between the concave lens and the card: put the lens in first.' } };
        const base = { ...s, ...rel }; const at = base.lens2X + base.d.lens2 + NEEDLE - base.d.scr;
        if (at > 99) return { ...rel, message: { key: 'no-room', tone: 'warn', title: 'No room for the needle there', detail: 'The card would have to stand off the end of the bench. Move the concave lens along the rail first.' } };
        return { ...rel, needle: 'v', stash: { screenX: base.screenX }, screenX: at, message: { key: 'needle-v', tone: 'info', title: 'The needle is between the concave lens and the card', detail: 'Its ends touch the middle of the concave lens and the plane of the card (or the tip of the pin). Read the two marks and note them: that gap is not exactly 20.0 cm, and the difference is the index correction for both u and v.' } };
      }),
      noteIndex: () => upd((s) => {
        if (!s.needle) return { message: { key: 'no-needle', tone: 'warn', title: 'The needle is not in place', detail: 'Choose "between the concave lens and the card" first, then read the two marks.' } };
        const rm = readScale(s.lens2X, rng); const rx = readScale(s.screenX + TOUCH_SIGMA * gaussian(rng), rng);
        const gap = rx - rm; const e = r2(NEEDLE - gap);
        const out = addRow(s, { kind: 'index', which: 'v', concave: s.concaveId, rm, rx, e, eTrue: r2(s.d.scr - s.d.lens2) });
        const c = corrections(out.log);
        return { ...out, message: { key: 'index', tone: 'ok', title: `Needle ${NEEDLE.toFixed(1)} cm, marks ${f2(gap, 2)} cm apart: correction ${e >= 0 ? '+' : ''}${f2(e)} cm`, detail: `${c.nv} trial${c.nv === 1 ? '' : 's'} so far; the mean is added to every scale difference between the concave lens and the card — I₁ and I₂ both. Do it two or three times: each touch is a little different.` } };
      }),

      /** With the concave lens out: the convex lens's own image on the card (or at the pin) is I₁; note where the card stands. */
      noteImage1: () => upd((s) => {
        if (s.lens2On === 'in') return { message: { key: 'i1-in', tone: 'warn', title: 'I₁ is found with the concave lens out', detail: 'Take the concave lens away, put the card where the convex lens alone makes its sharpest picture, then note it.' } };
        if (!s.vw.real) return { message: { key: 'i1-none', tone: 'warn', title: 'There is no real image to note', detail: 'The lamp is too near the convex lens (inside its focus). Move the lamp farther away.' } };
        const rs = readScale(s.screenX, rng);
        const soft = s.screenKind === 'card' && s.vw.sigma > SOFT; const pinOff = s.screenKind === 'pin' && Math.abs(s.pin.shifts[0]) > 0.006;
        return { i1: { mark: rs, sig: sigOf(s), method: s.screenKind, x: r3(s.vw.focus.x) }, message: soft || pinOff ? { key: 'i1-rough', tone: 'warn', title: `I₁ noted at ${f2(rs)}, but the picture was not sharp`, detail: 'A poorly placed I₁ goes into every u. Slide the card to the sharpest picture (or the pin to no parallax) and note it again.' } : { key: 'i1', tone: 'ok', title: `I₁ noted at ${f2(rs)} on the scale`, detail: 'Now put the concave lens in, between the convex lens and I₁, and leave the lamp and the convex lens alone.' } };
      }),

      /** With the concave lens in and the card at I₂: note the marks of the concave lens and the card with the I₁ already noted. */
      record: () => upd((s) => {
        if (s.needle) return { message: { key: 'needle-on', tone: 'warn', title: 'The needle is still in place', detail: 'Take it away before you take a reading.' } };
        if (s.lens2On !== 'in') return { message: { key: 'lens2-out', tone: 'warn', title: 'The concave lens is not on the bench', detail: 'Put it in, between the convex lens and I₁, and find the new image.' } };
        if (!s.i1) return { message: { key: 'no-i1', tone: 'warn', title: 'I₁ has not been noted', detail: 'Take the concave lens out, find the convex lens’s own sharp picture and note it: u is measured from the concave lens to it.' } };
        const vw = s.vw; const g = geom(s);
        const rm = readScale(s.lens2X, rng); const rs2 = readScale(s.screenX, rng);
        const pinGap = vw.focus ? Math.abs(g.scr.x - vw.focus.x) : null;
        const flags = {
          noImage: !vw.real, beyond: vw.beyond, sharp: vw.sigma > BLURRED ? 'blurred' : vw.sigma > SOFT ? 'soft' : null, limit: vw.sigmaBest > SOFT,
          offCard: Math.abs(vw.off) > CARD.h / 2 - 0.4, heights: Math.abs(s.lensY) > 0.3 || Math.abs(s.lens2Y) > 0.3, stale: s.i1.sig !== sigOf(s),
          unseen: s.screenKind === 'pin' && !s.pin.seen[0], pinOff: s.screenKind === 'pin' && pinGap !== null && pinGap > PIN_OFF,
        };
        const i1 = imageOne(g); const cv = CONCAVES[s.concaveId];
        const out = addRow(s, { kind: 'reading', concave: s.concaveId, convex: s.convexId, aperture: s.aperture, method: s.screenKind, rs1: s.i1.mark, rm, rs2, flags, fTrue: g.L2.fParaxial(), uTrue: i1 ? r3(i1.x - g.L2.x) : null, vTrue: vw.focus ? r3(vw.focus.x - g.L2.x) : null, lensF: cv.f });
        const bad = [
          vw.beyond ? 'the concave lens is past I₁: it gets light that is already spreading, and only spreads it more' : flags.noImage ? 'there is no real image to catch: u is not less than |f|' : null,
          flags.stale ? 'the lamp or the convex lens has been moved since I₁ was noted' : null, s.screenKind === 'card' && flags.sharp ? `the image on the card is ${flags.sharp}` : null,
          s.screenKind === 'card' && flags.offCard ? 'the image is off the card' : null, flags.unseen ? 'your eye is outside the beam' : null, flags.pinOff ? 'the pin is not at the image' : null,
        ].filter(Boolean);
        return { ...out, message: bad.length ? { key: 'reading-flagged', tone: 'warn', title: 'Recorded — but the reading is not good', detail: `${bad[0][0].toUpperCase()}${bad[0].slice(1)}${bad[1] ? `; ${bad[1]}` : ''}. Look at the note in the notebook.` } : { key: 'reading', tone: 'ok', title: `Reading ${out.rows.length} recorded`, detail: 'Move the concave lens to a new distance from I₁ — keeping u less than |f| — and find the card’s new sharp place.' } };
      }),
      clearRows: () => upd((s) => { const log = s.log.filter((r) => !(r.kind === 'reading' && r.concave === s.concaveId)); return { log, ...book(log, s.concaveId) }; }),
      clearLog: () => upd((s) => { const log = s.log.filter((r) => r.kind !== 'reading'); return { log, ...book(log, s.concaveId) }; }),
      reveal: () => upd((s) => (s.analysis.nGood >= 3 ? { revealed: true } : { message: { key: 'reveal-early', tone: 'warn', title: 'Record at least three good readings first', detail: 'The true values are shown once there is something to compare.' } })),
      peek: () => { const s = get(); const g = geom(s); return { ...g, vw: s.vw, pin: s.pin, f: CONCAVES[s.concaveId].f, f1: CONVEXES[s.convexId].f, d: s.d, i1: imageOne(g) }; },
      reset: () => { rng = mulberry32(SEED + 4); const b = INITIAL(rng); set((s) => ({ ...b, ...derive(b), log: s.log, ...book(s.log, b.concaveId), bench: s.bench + 1 })); },
    };
  });
}
