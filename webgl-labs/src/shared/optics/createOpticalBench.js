/**
 * createOpticalBench — the store of an optical-bench lab with one spherical mirror. The state is the bench as it stands: which mirror and
 * how much of it is uncovered, the lamp or the distant window as the object, the white card or the image pin on the screen upright, the
 * mark of each upright against the scale, the heights of the mirror and the screen, the knitting needle for the index correction. What
 * the card shows, where the real image is, how far off the pin is — all of it follows from tracing rays through that state (optics.js)
 * and is recomputed whenever the state changes. What the student keeps is what they read and note: the notebook.
 *
 * Nothing here knows the mirror formula. u and v in the notebook are the student's own scale readings and corrections; f = uv/(u+v)
 * is worked out from those, and the true values wait behind "Show the true values".
 */
import { create } from 'zustand';
import { mulberry32, linearFit, gaussian } from '../numerics.js';
import {
  MIRRORS, APERTURES, NEEDLE, TOUCH_SIGMA, CARD, OBJ_H, HEAD, view, parallax, raysOf, readScale, makeBench, mean, sd,
} from './optics.js';

export const SEED = 20261201;
const SOFT = 0.04; const BLURRED = 0.07;          // σ of a line on the card (cm): where an image starts to look soft, where it is plainly blurred
const PIN_OFF = 0.25;                              // cm: a pin this far from the image shows its parallax plainly
const MIN_LAMP = 5; const MIN_SCREEN = 3;          // the lamp and the screen cannot be pushed into the mirror's upright
const r2 = (x) => Number(x.toFixed(2)); const r3 = (x) => Number(x.toFixed(3)); const r4 = (x) => Number(x.toFixed(4));
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const f2 = (x, dp = 2) => (x === null || x === undefined || !Number.isFinite(x) ? '—' : x.toFixed(dp));

/** True geometry of the bench: the light is in the plane at each mark + that upright's index error. */
export const geom = (s) => ({
  m: { xv: s.mirrorX + s.d.mir, ym: s.mirrorY, R: MIRRORS[s.mirrorId].R, ap: APERTURES[s.aperture].semi },
  obj: { x: s.objectX + s.d.obj, y: 0, distant: s.object === 'window' },
  scr: { x: s.screenX + s.d.scr, y: s.screenY },
});
const NO_PIN = Object.freeze({ real: false, shifts: [0, 0], seen: [false, false] });
const derive = (s) => {
  const g = geom(s);
  return { vw: view(g), pin: s.screenKind === 'pin' ? parallax(g) : NO_PIN, rays: s.showRays ? raysOf(g) : null };
};

/* ── The notebook, and what it comes to ───────────────────────────────────────────────────────────────────────────────── */

/** The index corrections the student has measured with the needle: the mean of the trials, or null if none. */
export function corrections(log) {
  const pick = (w) => log.filter((r) => r.kind === 'index' && r.which === w).map((r) => r.e);
  const u = pick('u'); const v = pick('v');
  return { eu: u.length ? mean(u) : null, ev: v.length ? mean(v) : null, nu: u.length, nv: v.length };
}

/** The table: each reading with u and v made from the student's own readings and corrections, and what is wrong with it. */
export function rowsOf(log) {
  const c = corrections(log);
  const readings = log.filter((r) => r.kind === 'reading');
  const count = {};
  return readings.map((r) => {
    const u = r.ro - r.rm + (c.eu ?? 0); const v = r.rs - r.rm + (c.ev ?? 0);
    const f = (u * v) / (u + v);
    const valid = !r.flags.noImage && v > 0 && u > 0 && Number.isFinite(f);
    const notes = [
      r.flags.noImage ? 'no real image: the lamp is inside the focus' : null,
      r.method === 'card' && r.flags.sharp === 'blurred' ? 'image blurred' : null,
      r.method === 'card' && r.flags.sharp === 'soft' ? 'image soft' : null,
      r.method === 'card' && r.flags.offCard ? 'image off the card' : null,
      r.method === 'pin' && r.flags.unseen ? 'eye outside the beam: parallax could not be judged' : null,
      r.method === 'pin' && r.flags.pinOff ? 'pin not at the image: parallax' : null,
      r.flags.heights ? 'mirror not at the lamp’s height' : null,
      c.eu === null || c.ev === null ? 'no index correction' : null,
    ].filter(Boolean);
    return {
      id: r.id, trial: (count[r.mirror] = (count[r.mirror] ?? 0) + 1), mirror: r.mirror, method: r.method, u: f2(u), v: f2(v), uN: u, vN: v,
      invU: valid ? f2(1 / u, 5) : '—', invV: valid ? f2(1 / v, 5) : '—', f: valid ? f2(f) : '—', m: valid ? f2(v / u, 3) : '—',
      invUN: 1 / u, invVN: 1 / v, fN: f, valid, note: notes.join('; '), notes, fTrue: r.fTrue, uTrue: r.uTrue, vBest: r.vBest,
    };
  });
}

/** The result the notebook comes to: f from the rows (mean of uv/(u+v)), f from the 1/u–1/v graph, R = 2f, the rough f, the index corrections. */
export function analyse(log, forMirror) {
  const c = corrections(log); const all = rowsOf(log);
  const mirror = forMirror ?? all.at(-1)?.mirror ?? log.filter((r) => r.kind === 'rough').at(-1)?.mirror ?? null;
  const rows = all.filter((r) => r.mirror === mirror); const good = rows.filter((r) => r.valid);
  const out = { ...c, n: rows.length, nGood: good.length, mirror, summary: [], fMean: null, fSd: null, fGraph: null, slope: null, R: null, graph: [], spread: [], rough: null, notes: {}, line: null };
  const truth = rows.at(-1)?.fTrue ?? log.filter((r) => r.kind === 'rough' && r.mirror === mirror).at(-1)?.fTrue ?? null;

  const rough = log.filter((r) => r.kind === 'rough' && r.mirror === mirror).map((r) => ({ f: r.rs - r.rm + (c.ev ?? 0), sharp: r.sigma }));
  if (rough.length) {
    out.rough = { f: mean(rough.map((r) => r.f)), n: rough.length };
    out.summary.push({ label: 'Rough focal length, from the distant window', value: out.rough.f, unit: 'cm', dp: 1, actual: truth, n: rough.length, key: 'rough' });
  }
  if (c.eu !== null) out.summary.push({ label: 'Index correction for u (from the needle)', value: c.eu, unit: 'cm', dp: 2, n: c.nu, key: 'eu', actual: log.findLast((r) => r.kind === 'index' && r.which === 'u')?.eTrue });
  if (c.ev !== null) out.summary.push({ label: 'Index correction for v (from the needle)', value: c.ev, unit: 'cm', dp: 2, n: c.nv, key: 'ev', actual: log.findLast((r) => r.kind === 'index' && r.which === 'v')?.eTrue });
  if (good.length) {
    const fs = good.map((r) => r.fN);
    out.fMean = mean(fs); out.fSd = sd(fs); out.R = 2 * out.fMean;
    out.summary.push({ label: 'Focal length f, mean of uv/(u + v)', value: out.fMean, unit: 'cm', dp: 2, err: good.length > 1 ? out.fSd / Math.sqrt(good.length) : 0, actual: truth, n: good.length, key: 'fMean' });
  }
  if (good.length >= 3) {
    const fit = linearFit(good.map((r) => [r.invUN, r.invVN]));
    const xInt = -fit.intercept / fit.slope;
    out.slope = fit.slope; out.fGraph = 2 / (fit.intercept + xInt);
    const xs = good.map((r) => r.invUN); const lo = Math.min(...xs, 0); const hi = Math.max(...xs);
    out.line = [[lo, fit.slope * lo + fit.intercept], [hi, fit.slope * hi + fit.intercept]];
    out.summary.push({ label: 'Slope of the 1/v against 1/u graph (it should be −1)', value: fit.slope, unit: '', dp: 3, err: fit.seSlope, actual: -1, key: 'slope' });
    out.summary.push({ label: 'Focal length f from the intercepts of the graph (1/f)', value: out.fGraph, unit: 'cm', dp: 2, actual: truth, n: good.length, key: 'fGraph' });
  }
  if (out.R !== null) out.summary.push({ label: 'Radius of curvature R = 2f', value: out.R, unit: 'cm', dp: 1, actual: truth === null ? null : 2 * truth, key: 'R' });

  out.graph = good.length ? [{ name: '1/v against 1/u', points: good.map((r) => [r4(r.invUN), r4(r.invVN)]), line: out.line ? out.line.map((p) => [r4(p[0]), r4(p[1])]) : undefined }] : [];
  out.spread = good.length ? [{ name: 'f from each reading / cm', points: good.map((r) => [r.trial, r3(r.fN)]), connect: false }] : [];
  out.notes = {
    noIndex: rows.filter((r) => r.notes.includes('no index correction')).length, noImage: rows.filter((r) => !r.valid).length,
    blurred: rows.filter((r) => /blurred|soft/.test(r.note)).length, heights: rows.filter((r) => /lamp’s height/.test(r.note)).length,
    near: out.fMean ? good.filter((r) => r.uN < 1.25 * out.fMean).length : 0, far: out.fMean ? good.filter((r) => r.uN > 4.6 * out.fMean).length : 0,
    pin: rows.filter((r) => r.method === 'pin').length, card: rows.filter((r) => r.method === 'card').length,
    parallax: rows.filter((r) => /parallax/.test(r.note)).length, spreadFlag: out.fSd !== null && out.fMean && out.fSd / out.fMean > 0.04 ? 1 : 0,
  };
  return out;
}

/* ── The bench ───────────────────────────────────────────────────────────────────────────────────────────────────────── */

const INITIAL = (rng) => {
  const b = makeBench(rng);
  return {
    mirrorId: 'A', aperture: 'full', object: 'lamp', screenKind: 'card', showRays: false,
    mirrorX: 10, objectX: 52, screenX: 28, mirrorY: b.mirrorY, screenY: b.screenY, d: b.d,
    needle: null, stash: null, message: null, acts: 0, revealed: false,
  };
};

export function createOpticalBench() {
  let rng = mulberry32(SEED);
  return create((set, get) => {
    /** One change of the bench: the patch, the picture recomputed from the new state, and (if it has something to say) a message for this act. */
    const upd = (fn) => set((s) => {
      const patch = fn(s) ?? {};
      const { message, ...rest } = patch;
      const next = { ...s, ...rest };
      return { ...rest, ...derive(next), acts: s.acts + 1, message: message ? { ...message, at: s.acts + 1 } : null };
    });
    const release = (s) => (s.stash ? { ...s.stash, needle: null, stash: null } : { needle: null, stash: null });
    const keepClear = (s, p) => {                                             // after a move: the lamp and the screen stay in front of the mirror, the needle's partner follows the mirror
      const q = { ...s, ...p }; const out = { ...p };
      if (q.objectX < q.mirrorX + MIN_LAMP) out.objectX = q.mirrorX + MIN_LAMP;
      if (q.screenX < q.mirrorX + MIN_SCREEN) out.screenX = q.mirrorX + MIN_SCREEN;
      const xv = q.mirrorX + q.d.mir;
      if (q.needle === 'u') out.objectX = xv + NEEDLE - q.d.obj;
      if (q.needle === 'v') out.screenX = xv + NEEDLE - q.d.scr;
      return out;
    };
    const locked = { key: 'locked', tone: 'info', title: 'The knitting needle holds that upright', detail: 'It is in place between the pole of the mirror and that upright, for the index correction. Take the needle away to move it.' };
    const RANGE = { mirrorX: () => [3, 30], objectX: (s) => [s.mirrorX + MIN_LAMP, 98], screenX: (s) => [s.mirrorX + MIN_SCREEN, 99] };   // how far each upright can go
    const HELD_BY = { objectX: 'u', screenX: 'v' };                                                                                    // which needle position holds which upright
    const move = (which, x) => upd((s) => {
      if (HELD_BY[which] && s.needle === HELD_BY[which]) return { message: locked };
      const [lo, hi] = RANGE[which](s);
      return keepClear(s, { [which]: Number(clamp(Number(x), lo, hi).toFixed(3)) });
    });
    const nextId = (s) => `${s.log.length}`;
    /** The notebook as the bench shows it: the table and the result are those of the mirror on the upright; each mirror keeps its own lines in the one log. */
    const book = (log, mirror) => ({ rows: rowsOf(log).filter((r) => r.mirror === mirror), analysis: analyse(log, mirror) });
    const addRow = (s, row) => { const log = [...s.log, { id: nextId(s), ...row }]; return { log, ...book(log, row.mirror ?? s.mirrorId) }; };

    const init = INITIAL(rng);
    return {
      ...init, ...derive(init), log: [], rows: [], analysis: analyse([]), bench: 0,
      tick: () => {},
      setMirror: (id) => upd((s) => ({ mirrorId: id, ...book(s.log, id), message: { key: 'mirror', tone: 'info', title: `${MIRRORS[id].label} is on the upright`, detail: 'Its focal length is the thing to find. The upright, and its index error, are the same.' } })),
      setAperture: (a) => upd(() => ({ aperture: a })),
      setObject: (o) => upd((s) => ({ object: o, ...(s.needle === 'u' ? release(s) : {}) })),
      setScreenKind: (k) => upd(() => ({ screenKind: k })),
      setShowRays: (v) => upd(() => ({ showRays: v === true || v === 'on' })),
      setObjectX: (x) => move('objectX', x), setScreenX: (x) => move('screenX', x), setMirrorX: (x) => move('mirrorX', x),
      nudge: (which, dx) => { const s = get(); move(`${which}X`, s[`${which}X`] + dx); },
      setMirrorY: (y) => upd(() => ({ mirrorY: Number(clamp(Number(y), -2.5, 2.5).toFixed(3)) })),
      setScreenY: (y) => upd(() => ({ screenY: Number(clamp(Number(y), -2.5, 2.5).toFixed(3)) })),

      /** The knitting needle: held between the pole of the mirror and the lamp (u) or the screen (v), so that the gap between the planes is exactly 20.0 cm. */
      setNeedle: (w) => upd((s) => {
        const rel = release(s); const base = { ...s, ...rel };
        if (w === 'off') return rel;
        const xv = base.mirrorX + base.d.mir;
        if (w === 'u') {
          if (base.object === 'window') return { ...rel, message: { key: 'needle-window', tone: 'warn', title: 'No lamp to measure with', detail: 'Switch the object back to the lamp: the needle goes between the mirror and the lamp.' } };
          return { ...rel, needle: 'u', stash: { objectX: base.objectX }, objectX: xv + NEEDLE - base.d.obj, message: { key: 'needle-u', tone: 'info', title: 'The needle is between the pole and the lamp', detail: 'Its ends touch the pole of the mirror and the cross-wire plane. Read the two marks on the scale; the gap between the marks, plus the correction, is the needle’s length. Note it, then do it again.' } };
        }
        return { ...rel, needle: 'v', stash: { screenX: base.screenX }, screenX: xv + NEEDLE - base.d.scr, message: { key: 'needle-v', tone: 'info', title: 'The needle is between the pole and the screen', detail: 'Its ends touch the pole of the mirror and the plane of the card (or the tip of the pin). Read the two marks and note them.' } };
      }),
      /** Read the two marks the needle ties together, and file what is left over as an index correction. */
      noteIndex: () => upd((s) => {
        if (!s.needle) return { message: { key: 'no-needle', tone: 'warn', title: 'The needle is not in place', detail: 'Choose "between pole and lamp" or "between pole and screen" first, then read the two marks.' } };
        const rm = readScale(s.mirrorX, rng); const touch = TOUCH_SIGMA * gaussian(rng);
        const rx = readScale((s.needle === 'u' ? s.objectX : s.screenX) + touch, rng);
        const e = r2(NEEDLE - (rx - rm));
        const row = { kind: 'index', which: s.needle, mirror: s.mirrorId, rm, rx, e, eTrue: s.needle === 'u' ? r2(s.d.obj - s.d.mir) : r2(s.d.scr - s.d.mir) };
        const out = addRow(s, row); const c = corrections(out.log);
        return { ...out, message: { key: 'index', tone: 'ok', title: `Needle ${NEEDLE.toFixed(1)} cm, marks ${f2(rx - rm, 2)} cm apart: correction ${e >= 0 ? '+' : ''}${f2(e)} cm`, detail: `${s.needle === 'u' ? c.nu : c.nv} trial${(s.needle === 'u' ? c.nu : c.nv) === 1 ? '' : 's'} so far; the mean is what is added to a scale difference. Do it two or three times: each touch is a little different.` } };
      }),

      /** The window's image on the card: the distance from the pole to the card is a first value of f. */
      noteRough: () => upd((s) => {
        if (s.object !== 'window') return { message: { key: 'no-window', tone: 'warn', title: 'The rough focal length is found with the distant window', detail: 'Switch the object to the window, move the card until its picture is sharp, then note it.' } };
        if (s.screenKind !== 'card') return { message: { key: 'no-card', tone: 'warn', title: 'Use the white card for this', detail: 'The window forms a bright picture on the card; put the card on the upright.' } };
        const rm = readScale(s.mirrorX, rng); const rs = readScale(s.screenX, rng);
        const out = addRow(s, { kind: 'rough', mirror: s.mirrorId, rm, rs, sigma: r4(s.vw.sigma), fTrue: MIRRORS[s.mirrorId].R / 2 });
        const soft = s.vw.sigma > SOFT;
        return { ...out, message: soft ? { key: 'rough-soft', tone: 'warn', title: 'Noted, but the picture was not sharp', detail: 'Slide the card to and fro until the window’s frame is as sharp as it will go, then note it again.' } : { key: 'rough', tone: 'ok', title: 'Rough focal length noted', detail: 'It is only roughly f: the window is not at infinity and the index error is still in it. Put the lamp at about 1.5 f and begin.' } };
      }),

      /** Note the three marks and the state of the picture as one line of the notebook. */
      record: () => upd((s) => {
        if (s.needle) return { message: { key: 'needle-on', tone: 'warn', title: 'The needle is still in place', detail: 'Take it away before you take a reading.' } };
        if (s.object !== 'lamp') return { message: { key: 'window-on', tone: 'warn', title: 'The window is for the rough focal length', detail: 'Switch the object back to the lamp to take readings of u and v.' } };
        const vw = s.vw; const g = geom(s); const mir = MIRRORS[s.mirrorId];
        const ro = readScale(s.objectX, rng); const rm = readScale(s.mirrorX, rng); const rs = readScale(s.screenX, rng);
        const pinGap = vw.focus ? Math.abs(g.scr.x - vw.focus.x) : null;
        const flags = {
          noImage: !vw.real, sharp: vw.sigma > BLURRED ? 'blurred' : vw.sigma > SOFT ? 'soft' : null,
          offCard: Math.abs(vw.off) > CARD.h / 2 - 0.4, heights: Math.abs(s.mirrorY) > 0.3,
          unseen: s.screenKind === 'pin' && !s.pin.seen[0], pinOff: s.screenKind === 'pin' && pinGap !== null && pinGap > PIN_OFF,
        };
        const row = {
          kind: 'reading', mirror: s.mirrorId, aperture: s.aperture, method: s.screenKind, ro, rm, rs, flags, fTrue: mir.R / 2,
          uTrue: r3(g.obj.x - g.m.xv), vBest: vw.focus ? r3(vw.focus.v) : null, vScreen: r3(g.scr.x - g.m.xv), sigma: r4(vw.sigma),
        };
        const out = addRow(s, row);
        const bad = [flags.noImage ? 'there is no real image to catch' : null, s.screenKind === 'card' && flags.sharp ? `the image on the card is ${flags.sharp}` : null, s.screenKind === 'card' && flags.offCard ? 'the image is off the card' : null, flags.unseen ? 'your eye is outside the reflected beam' : null, flags.pinOff ? 'the pin is not at the image' : null].filter(Boolean);
        return {
          ...out, message: bad.length
            ? { key: 'reading-flagged', tone: 'warn', title: 'Recorded — but the reading is not good', detail: `${bad[0][0].toUpperCase()}${bad[0].slice(1)}${bad[1] ? `; ${bad[1]}` : ''}. Look at the note in the notebook.` }
            : { key: 'reading', tone: 'ok', title: `Reading ${out.rows.length} recorded`, detail: 'Move the lamp to a new distance, between 1.5 f and 4 f, and find the sharp image again.' },
        };
      }),
      clearRows: () => upd((s) => { const log = s.log.filter((r) => !(r.kind === 'reading' && r.mirror === s.mirrorId)); return { log, ...book(log, s.mirrorId) }; }),
      clearLog: () => upd((s) => { const log = s.log.filter((r) => r.kind !== 'reading'); return { log, ...book(log, s.mirrorId) }; }),
      reveal: () => upd((s) => (s.analysis.nGood >= 3 ? { revealed: true } : { message: { key: 'reveal-early', tone: 'warn', title: 'Record at least three good readings first', detail: 'The true values are shown once there is something to compare.' } })),
      peek: () => { const s = get(); return { ...geom(s), vw: s.vw, pin: s.pin, f: MIRRORS[s.mirrorId].R / 2, d: s.d }; },
      /** A fresh bench: everything back where it began, the notebook kept. The bench (its index and height errors) is the same one. */
      reset: () => { rng = mulberry32(SEED); const b = INITIAL(rng); set((s) => ({ ...b, ...derive(b), log: s.log, ...book(s.log, b.mirrorId), bench: s.bench + 1 })); },
    };
  });
}

export { MIRRORS, APERTURES, CARD, OBJ_H, HEAD, SOFT, BLURRED, PIN_OFF };
