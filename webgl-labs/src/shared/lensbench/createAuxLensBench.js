/**
 * createAuxLensBench — the store of the convex-mirror lab: a pin O, a convex lens, the convex mirror and a second pin I on an optical bench. The state
 * is the bench as it stands: which mirror, how much of the lens is uncovered, whether the mirror is on the bench or put away, the mark of each upright
 * against the scale, the heights of the lens, the mirror and the pin I, the knitting needle for the index correction. What the eye sees — where the
 * lens's image of O is, where the image comes back to once the mirror is in — follows from tracing rays through that state (auxlens.js) and is
 * recomputed whenever the state changes. What the student keeps is what they read and note: the notebook.
 *
 * Nothing here knows R = (position of I) − (position of the mirror). The radius in the notebook is made from the student's own scale readings and their
 * index correction; the true value waits behind "Show the true values".
 */
import { create } from 'zustand';
import { mulberry32, linearFit, gaussian } from '../numerics.js';
import { readScale } from '../optics/optics.js';
import {
  MIRRORS, STOPS, NEEDLE, PIN_OFF, geometry, view, raysOf, makeBench, mean, sd,
} from './auxlens.js';

export const SEED = 20270115;
export { MIRRORS, STOPS };
const TOUCH_SIGMA = 0.03;
const COINCIDE = 0.3;                              // cm: the returned image this far from the pin O shows its parallax plainly
const LEVEL = 0.3;                                 // cm: the lens, the mirror and the pin I within this of the pin O's height count as aligned
const GAP_LENS = 5; const GAP_MIRROR = 4; const GAP_PIN = 3;     // cm: carriages cannot be pushed into each other
const r2 = (x) => Number(x.toFixed(2)); const r3 = (x) => Number(x.toFixed(3));
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const f2 = (x, dp = 2) => (x === null || x === undefined || !Number.isFinite(x) ? '—' : x.toFixed(dp));

/* ── The notebook, and what it comes to ───────────────────────────────────────────────────────────────────────────────── */

/** The index correction measured with the needle: the mean of the trials (what is added to the difference of the marks of the mirror and the pin I). */
export function correction(log) {
  const e = log.filter((r) => r.kind === 'index').map((r) => r.e);
  return { e: e.length ? mean(e) : null, n: e.length };
}

/** The table: each reading with v₁, d and R made from the student's own readings and correction, and what is wrong with it. */
export function rowsOf(log) {
  const c = correction(log); const count = {};
  return log.filter((r) => r.kind === 'reading').map((r) => {
    const v1 = r.rI - r.rL; const d = r.rM - r.rL; const u = r.rL - r.rO;
    const R = r.rI - r.rM + (c.e ?? 0); const valid = !r.flags.noImage && !r.flags.noReturn && R > 0;
    const notes = [
      r.flags.noImage ? 'no real image of the pin from the lens: it is inside the focus' : null,
      r.flags.noReturn ? 'no image comes back from the mirror' : null,
      r.flags.pinOff ? 'the pin I was not at the image: parallax' : null,
      r.flags.mirrorOff ? 'the image did not coincide with the pin O: parallax' : null,
      r.flags.unseen ? 'the eye was outside the returned beam' : null,
      r.flags.heights ? 'lens, mirror and pins were not at one height' : null,
      c.e === null ? 'no index correction' : null,
    ].filter(Boolean);
    return {
      id: r.id, trial: (count[r.mirror] = (count[r.mirror] ?? 0) + 1), mirror: r.mirror, stop: r.stop,
      rO: f2(r.rO), rL: f2(r.rL), rI: f2(r.rI), rM: f2(r.rM), u: f2(u, 2), v1: f2(v1), d: f2(d),
      R: valid ? f2(R, 2) : '—', f: valid ? f2(R / 2, 2) : '—',
      u1N: u, v1N: v1, dN: d, RN: R, fN: R / 2, valid, note: notes.join('; '), notes, RTrue: r.RTrue,
    };
  });
}

/** The result the notebook comes to: R from the rows (mean of the differences), R from the line d = v₁ − R, f = R/2, the index correction. */
export function analyse(log, forMirror) {
  const c = correction(log); const all = rowsOf(log);
  const mirror = forMirror ?? all.at(-1)?.mirror ?? null;
  const rows = all.filter((r) => r.mirror === mirror); const good = rows.filter((r) => r.valid);
  const out = { e: c.e, n: c.n, nRows: rows.length, nGood: good.length, mirror, summary: [], RMean: null, RSd: null, RGraph: null, slope: null, f: null, graph: [], spread: [], flags: [], line: null };
  const truth = rows.at(-1)?.RTrue ?? null;
  if (c.e !== null) out.summary.push({ label: 'Index correction (pole of the mirror to the pin I, from the needle)', value: c.e, unit: 'cm', dp: 2, n: c.n, key: 'e', actual: log.findLast((r) => r.kind === 'index')?.eTrue });
  if (good.length) {
    const Rs = good.map((r) => r.RN);
    out.RMean = mean(Rs); out.RSd = sd(Rs); out.f = out.RMean / 2;
    const se = good.length > 1 ? out.RSd / Math.sqrt(good.length) : 0;
    out.summary.push({ label: 'Radius of curvature R, mean of the readings', value: out.RMean, unit: 'cm', dp: 1, err: se, actual: truth, n: good.length, key: 'R' });
    out.summary.push({ label: 'Focal length of the convex mirror f = R/2', value: out.f, unit: 'cm', dp: 2, err: se / 2, actual: truth === null ? null : truth / 2, key: 'f' });
  }
  const spreadV = good.length > 2 ? Math.max(...good.map((r) => r.v1N)) - Math.min(...good.map((r) => r.v1N)) : 0;
  if (good.length >= 3 && spreadV >= 3) {
    const fit = linearFit(good.map((r) => [r.v1N, r.dN]));
    out.slope = fit.slope; out.RGraph = -fit.intercept + (c.e ?? 0);
    const xs = good.map((r) => r.v1N); const lo = Math.min(...xs); const hi = Math.max(...xs);
    out.line = [[lo, fit.slope * lo + fit.intercept], [hi, fit.slope * hi + fit.intercept]];
    out.summary.push({ label: 'Slope of the d against v₁ graph (it should be +1)', value: fit.slope, unit: '', dp: 3, err: fit.seSlope, actual: 1, key: 'slope' });
    out.summary.push({ label: 'R from the intercept of the graph (d = v₁ − R)', value: out.RGraph, unit: 'cm', dp: 1, err: fit.seIntercept, actual: truth, n: good.length, key: 'RGraph' });
  }
  out.graph = good.length ? [{ name: 'd against v₁', points: good.map((r) => [r2(r.v1N), r2(r.dN)]), line: out.line ? out.line.map((p) => [r2(p[0]), r2(p[1])]) : undefined }] : [];
  out.spread = good.length ? [{ name: 'R from each reading / cm', points: good.map((r) => [r.trial, r2(r.RN)]), connect: false }] : [];
  const k = (re) => rows.filter((r) => re.test(r.note)).length;
  const bad = { noIndex: k(/no index correction/), noImage: rows.filter((r) => !r.valid).length, parallax: k(/parallax/), unseen: k(/outside the returned beam/), heights: k(/one height/) };
  out.flags = [
    bad.noIndex ? `${bad.noIndex} without an index correction` : null, bad.noImage ? `${bad.noImage} with no image to work from (not counted)` : null,
    bad.parallax ? `${bad.parallax} with parallax left in a pin` : null, bad.unseen ? `${bad.unseen} with the eye outside the returned beam` : null,
    bad.heights ? `${bad.heights} with the uprights at different heights` : null,
    out.RSd !== null && out.RMean && out.RSd / out.RMean > 0.04 ? 'the values of R differ by more than the readings can explain' : null,
  ].filter(Boolean);
  return out;
}

/* ── The bench ────────────────────────────────────────────────────────────────────────────────────────────────────────── */

const derive = (s) => {
  const g = geometry(s); const vw = view(g);
  return { vw, rays: s.showRays ? raysOf(g, vw) : null };
};
const INITIAL = (rng) => {
  const b = makeBench(rng);
  return {
    mirrorId: 'A', stop: 'full', mirrorOn: false, showRays: false,
    pinOX: 3, lensX: 25, mirrorX: 50, pinIX: 75, lensY: b.lensY, mirrorY: b.mirrorY, pinY: b.pinY, d: b.d,
    needle: null, stash: null, message: null, acts: 0, revealed: false,
  };
};

export function createAuxLensBench() {
  let rng = mulberry32(SEED);
  return create((set, get) => {
    const upd = (fn) => set((s) => {
      const patch = fn(s) ?? {}; const { message, ...rest } = patch; const next = { ...s, ...rest };
      return { ...rest, ...derive(next), acts: s.acts + 1, message: message ? { ...message, at: s.acts + 1 } : null };
    });
    const book = (log, mirror) => ({ rows: rowsOf(log).filter((r) => r.mirror === mirror), analysis: analyse(log, mirror) });
    const addRow = (s, row) => { const log = [...s.log, { id: `${s.log.length}`, ...row }]; return { log, ...book(log, s.mirrorId) }; };
    const release = (s) => (s.stash ? { ...s.stash, needle: null, stash: null } : { needle: null, stash: null });
    /** After a move: the needle's partner follows the mirror. */
    const follow = (s, p) => {
      const q = { ...s, ...p }; const out = { ...p };
      if (q.needle === 'r') out.pinIX = q.mirrorX + q.d.M + NEEDLE - q.d.I;
      return out;
    };
    const locked = { key: 'locked', tone: 'info', title: 'The knitting needle holds the pin I', detail: 'It is in place between the pole of the mirror and the tip of the pin I, for the index correction. Take the needle away to move the pin.' };
    /** How far each carriage can go: it stops against its neighbours on the rail. */
    const RANGE = {
      pinOX: (s) => [2, s.lensX - GAP_LENS],
      lensX: (s) => [s.pinOX + GAP_LENS, (s.mirrorOn ? s.mirrorX - GAP_MIRROR : s.pinIX - GAP_LENS)],
      mirrorX: (s) => [s.lensX + GAP_MIRROR, Math.min(s.pinIX - GAP_PIN, s.needle ? 98 - NEEDLE - 1 : 98)],
      pinIX: (s) => [(s.mirrorOn ? s.mirrorX + GAP_PIN : s.lensX + GAP_LENS), 98],
    };
    /** What each carriage stops against at the low end and at the high end of its travel. */
    const ABUT = {
      pinOX: () => ['the end of the rail', 'the lens upright'],
      lensX: (s) => ['the pin O upright', s.mirrorOn ? 'the mirror upright' : 'the pin I upright'],
      mirrorX: () => ['the lens upright', 'the pin I upright'],
      pinIX: (s) => [s.mirrorOn ? 'the mirror upright' : 'the lens upright', 'the end of the rail'],
    };
    const move = (which, x) => upd((s) => {
      if (which === 'pinIX' && s.needle === 'r') return { message: locked };
      const want = Number(x); const [lo, hi] = RANGE[which](s); const got = clamp(want, lo, Math.max(lo, hi));
      const patch = follow(s, { [which]: Number(got.toFixed(3)) });
      if (Math.abs(got - want) < 1e-6) return patch;
      const [below, above] = ABUT[which](s);
      return { ...patch, message: { key: 'blocked', tone: 'info', title: `The upright is against ${want < lo ? below : above}`, detail: 'Two carriages cannot pass each other on the rail: move the other one first.' } };
    });
    const init = INITIAL(rng);
    return {
      ...init, ...derive(init), log: [], rows: [], analysis: analyse([]), bench: 0,
      tick: () => {},
      setMirror: (id) => upd((s) => ({ mirrorId: id, ...book(s.log, id), message: { key: 'mirror', tone: 'info', title: `${MIRRORS[id].label} is on the shelf`, detail: 'Its radius of curvature is the thing to find. The uprights, and their index errors, are the same.' } })),
      setStop: (a) => upd(() => ({ stop: a })),
      setMirrorOn: (v) => upd((s) => {
        if (!(v === 'in' || v === true)) return { ...release(s), mirrorOn: false };
        const lo = s.lensX + GAP_MIRROR; const hi = s.pinIX - GAP_PIN;
        if (hi < lo) return { message: { key: 'no-room', tone: 'warn', title: 'There is no room for the mirror', detail: 'The pin I is too near the lens to put the mirror between them. Move the pin O nearer the lens, so that the image falls farther away, and find the image again.' } };
        return { mirrorOn: true, mirrorX: Number(clamp(s.mirrorX, lo, hi).toFixed(3)) };
      }),
      setShowRays: (v) => upd(() => ({ showRays: v === 'on' || v === true })),
      setPinOX: (x) => move('pinOX', x), setLensX: (x) => move('lensX', x), setMirrorX: (x) => move('mirrorX', x), setPinIX: (x) => move('pinIX', x),
      nudge: (which, dx) => { const s = get(); const key = { pin: 'pinOX', lens: 'lensX', mirror: 'mirrorX', image: 'pinIX' }[which]; return move(key, s[key] + dx); },
      setLensY: (y) => upd(() => ({ lensY: Number(clamp(Number(y), -2.5, 2.5).toFixed(3)) })),
      setMirrorY: (y) => upd(() => ({ mirrorY: Number(clamp(Number(y), -2.5, 2.5).toFixed(3)) })),
      setPinY: (y) => upd(() => ({ pinY: Number(clamp(Number(y), -2.5, 2.5).toFixed(3)) })),

      /** The knitting needle: held between the pole of the mirror and the tip of the pin I, the gap between the planes exactly 20.0 cm. */
      setNeedle: (w) => upd((s) => {
        const rel = release(s); const base = { ...s, ...rel };
        if (w === 'off') return rel;
        if (!base.mirrorOn) return { ...rel, message: { key: 'needle-mirror', tone: 'warn', title: 'The mirror is not on the bench', detail: 'The needle goes between the pole of the mirror and the pin I: put the mirror on the bench first.' } };
        const xv = base.mirrorX + base.d.M;
        return { ...rel, needle: 'r', stash: { pinIX: base.pinIX }, pinIX: xv + NEEDLE - base.d.I, message: { key: 'needle', tone: 'info', title: 'The needle is between the pole and the pin I', detail: 'Its ends touch the pole of the mirror and the tip of the pin. Read the two marks; the gap between them, plus the correction, is the needle’s length. Note it, then do it again.' } };
      }),
      noteIndex: () => upd((s) => {
        if (!s.needle) return { message: { key: 'no-needle', tone: 'warn', title: 'The needle is not in place', detail: 'Put the mirror on the bench and choose "between pole and pin I" first, then read the two marks.' } };
        const rm = readScale(s.mirrorX, rng); const touch = TOUCH_SIGMA * gaussian(rng);
        const ri = readScale(s.pinIX + touch, rng);
        const e = r2(NEEDLE - (ri - rm));
        const out = addRow(s, { kind: 'index', mirror: s.mirrorId, rm, ri, e, eTrue: r2(s.d.I - s.d.M) });
        const c = correction(out.log);
        return { ...out, message: { key: 'index', tone: 'ok', title: `Needle ${NEEDLE.toFixed(1)} cm, marks ${f2(ri - rm, 2)} cm apart: correction ${e >= 0 ? '+' : ''}${f2(e)} cm`, detail: `${c.n} trial${c.n === 1 ? '' : 's'} so far; the mean is what is added to the difference of the marks. Do it two or three times: each touch is a little different.` } };
      }),

      /** Note the four marks and the state of the two parallax tests as one line of the notebook. */
      record: () => upd((s) => {
        if (s.needle) return { message: { key: 'needle-on', tone: 'warn', title: 'The needle is still in place', detail: 'Take it away before you take a reading.' } };
        if (!s.mirrorOn) return { message: { key: 'mirror-out', tone: 'warn', title: 'The mirror is not on the bench', detail: 'A reading is taken with the mirror in, when the image of the pin O has come back on the pin O. Put the mirror between the lens and the pin I first.' } };
        const g = geometry(s); const { lv, rv, pin2 } = s.vw;
        const rO = readScale(s.pinOX, rng); const rL = readScale(s.lensX, rng); const rM = readScale(s.mirrorX, rng); const rI = readScale(s.pinIX, rng);
        const flags = {
          noImage: !lv.real, noReturn: !(rv && rv.real),
          pinOff: lv.real && Math.abs(g.P.x - lv.x) > PIN_OFF,
          mirrorOff: Boolean(rv && rv.real) && Math.abs(rv.x - g.O.x) > COINCIDE,
          unseen: Boolean(rv && rv.real) && !pin2.seen[0],
          heights: Math.max(Math.abs(s.lensY), Math.abs(s.mirrorY), Math.abs(s.pinY)) > LEVEL,
        };
        const row = { kind: 'reading', mirror: s.mirrorId, stop: s.stop, rO, rL, rM, rI, flags, RTrue: MIRRORS[s.mirrorId].R, v1True: lv.real ? r3(lv.x - g.L.x) : null, returnedAt: rv && rv.real ? r3(rv.x - g.O.x) : null };
        const out = addRow(s, row);
        const bad = [
          flags.noImage ? 'the lens makes no real image of the pin' : null, flags.noReturn ? 'no image comes back from the mirror' : null,
          flags.pinOff ? 'the pin I is not at the image of O' : null, flags.mirrorOff ? 'the image has not come back on the pin O' : null,
          flags.unseen ? 'your eye is outside the returned beam' : null, flags.heights ? 'the lens, the mirror and the pins are not at one height' : null,
        ].filter(Boolean);
        return {
          ...out, message: bad.length
            ? { key: 'reading-flagged', tone: 'warn', title: 'Recorded — but the reading is not good', detail: `${bad[0][0].toUpperCase()}${bad[0].slice(1)}${bad[1] ? `; ${bad[1]}` : ''}. Look at the note in the notebook.` }
            : { key: 'reading', tone: 'ok', title: `Reading ${out.rows.length} recorded`, detail: 'Take the mirror away, move the pin O to a new distance from the lens, find the image I again, then bring the mirror back.' },
        };
      }),
      clearRows: () => upd((s) => { const log = s.log.filter((r) => !(r.kind === 'reading' && r.mirror === s.mirrorId)); return { log, ...book(log, s.mirrorId) }; }),
      clearLog: () => upd((s) => { const log = s.log.filter((r) => r.kind !== 'reading'); return { log, ...book(log, s.mirrorId) }; }),
      reveal: () => upd((s) => (s.analysis.nGood >= 3 ? { revealed: true } : { message: { key: 'reveal-early', tone: 'warn', title: 'Record at least three good readings first', detail: 'The true values are shown once there is something to compare.' } })),
      peek: () => { const s = get(); const g = geometry(s); return { ...g, vw: s.vw, R: MIRRORS[s.mirrorId].R, f: MIRRORS[s.mirrorId].R / 2, d: s.d }; },
      /** A fresh bench: everything back where it began, the notebook kept. The bench (its index and height errors) is the same one. */
      reset: () => { rng = mulberry32(SEED); const b = INITIAL(rng); set((s) => ({ ...b, ...derive(b), log: s.log, ...book(s.log, b.mirrorId), bench: s.bench + 1 })); },
    };
  });
}
