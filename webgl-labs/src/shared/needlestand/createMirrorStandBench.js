/**
 * createMirrorStandBench — the store of the concave-mirror liquid lab (XII-PHY-B08). A horizontal needle in a clamp on a stand, above a concave mirror lying
 * face up with its axis vertical; liquid is poured into the mirror. The state is the bench as it stands: which mirror and liquid, the depth of the layer, the
 * height of the clamp and the sideways position of the stand. What the eye sees follows from tracing the light from the tip through the liquid and off the
 * mirror (stand.js). What the student keeps is what they read: the stand's scale at the clamp's index line when the tip touches the pole, and when the tip
 * and its image coincide, without the liquid and with it; R and R′ are differences of those readings, μ = R/R′ is worked out from them, and the true values
 * wait behind "Show the true values".
 */
import { create } from 'zustand';
import { mulberry32 } from '../numerics.js';
import { readScale, mean, sd, PIN_SEEN } from '../optics/optics.js';
import { MIRRORS, LIQUIDS, MAX_DEPTH, coverDepth, geom as geomOf, view, parallax, raysOf } from './stand.js';

export const SEED = 20261202;
const r2 = (x) => Number(x.toFixed(2)); const r3 = (x) => Number(x.toFixed(3)); const r4 = (x) => Number(x.toFixed(4));
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const f2 = (x, dp = 2) => (x === null || x === undefined || !Number.isFinite(x) ? '—' : x.toFixed(dp));
export const TOUCH = 0.12;             // cm: the tip is "touching" the pole when it is this near it (it and its reflection meet)
export const SEE_PAR = 0.25;           // cm: a tip this far from its image shows its parallax plainly
export const SEE_SIDE = 0.15;          // cm: a tip this far sideways of its image is plainly beside it
export const THIN = 1.0;               // cm: a layer deeper than this is not thin beside a radius of curvature of 20 to 30 cm
export const TOP = 62;                 // cm: the top of the stand's scale
export const POUR = 0.25;              // cm of depth in one pour
export const SLIDE = [5.5, 16.5];      // cm: the slide's own scale, which its pointer reads

/** What a layer of this depth looks like to the eye (no numbers: nobody reads a depth of a quarter of a centimetre off a dish). */
export const layerWord = (t, cover) => (t <= 0 ? 'none' : t < cover - 1e-9 ? 'a film that does not cover the whole mirror' : t <= THIN ? 'a thin layer covering the mirror' : t < 2 ? 'a layer that is not thin' : 'a deep layer');

/* ── The notebook ────────────────────────────────────────────────────────────────────────────────────────────────── */

/** The table: one line for each coincidence with liquid, with the pole reading and the empty-mirror reading that were in the notebook for that mirror just before it. */
export function rowsOf(log) {
  const pole = {}; const air = {}; const rows = [];
  for (const e of log) {
    if (e.kind === 'pole') { pole[e.mirrorId] = e; continue; }
    if (e.kind !== 'coincide') continue;
    if (e.depth <= 0) { air[e.mirrorId] = e; continue; }
    const p = pole[e.mirrorId] ?? null; const a = air[e.mirrorId] ?? null;
    const R = p && a ? a.r - p.r : null; const Rp = p ? e.r - p.r : null; const mu = R && Rp ? R / Rp : null;
    const valid = Boolean(p && a && !e.flags.noImage && !a.flags.noImage && mu !== null && mu > 1 && Rp > 0);
    const flag = (k) => e.flags[k] || a?.flags[k];
    const notes = [
      p ? null : 'no pole reading: R and R′ are measured from the pole', a ? null : 'no empty-mirror reading: R is not known yet',
      e.flags.noImage ? 'no real image of the tip was found' : null,
      flag('parallax') ? 'parallax left: the tip was not at its image' : null, flag('side') ? 'the tip was not over the centre: the image was beside it' : null,
      flag('unseen') ? 'the eye was outside the beam' : null, e.flags.bare ? 'the liquid did not cover the whole mirror: two images of the tip' : null,
      e.flags.thick ? 'the layer was not thin beside the radius' : null,
      mu !== null && mu <= 1 ? 'μ not greater than 1: R′ must be less than R' : null,
    ].filter(Boolean);
    rows.push({
      id: e.id, mirrorId: e.mirrorId, liquidId: e.liquidId, mirror: MIRRORS[e.mirrorId].label, liquid: LIQUIDS[e.liquidId].label, p: f2(p?.r), ra: f2(a?.r), rl: f2(e.r),
      R: f2(R), Rp: f2(Rp), mu: valid ? f2(mu, 4) : '—', muN: mu, RN: R, RpN: Rp, valid, note: notes.join('; '), notes, nTrue: LIQUIDS[e.liquidId].n, RTrue: MIRRORS[e.mirrorId].R,
    });
  }
  rows.forEach((r, i) => { r.trial = i + 1; });
  return rows;
}

/** What the notebook comes to for one liquid: R, R′ and μ (mean, scatter), and the line R′ against R through the origin. */
export function analyse(log, liquidId) {
  const all = rowsOf(log); const rows = all.filter((r) => r.liquidId === liquidId); const good = rows.filter((r) => r.valid);
  const out = { n: rows.length, nGood: good.length, liquidId, summary: [], mu: null, muSd: null, R: null, Rp: null, slopeMu: null, spread: [], rr: [], notes: {}, flags: [] };
  if (good.length) {
    const mus = good.map((r) => r.muN); out.mu = mean(mus); out.muSd = sd(mus); out.R = mean(good.map((r) => r.RN)); out.Rp = mean(good.map((r) => r.RpN));
    const mirrors = [...new Set(good.map((r) => r.mirrorId))]; const nTrue = LIQUIDS[liquidId].n;
    out.summary.push({ label: 'Radius of curvature R of the mirror, from the empty-mirror readings', value: out.R, unit: 'cm', dp: 2, n: good.length, key: 'R', actual: mirrors.length === 1 ? MIRRORS[mirrors[0]].R : undefined });
    out.summary.push({ label: 'Apparent radius R′ with the liquid in', value: out.Rp, unit: 'cm', dp: 2, n: good.length, key: 'Rp' });
    out.summary.push({ label: 'Refractive index μ, the mean of R/R′', value: out.mu, unit: '', dp: 3, err: good.length > 1 ? out.muSd / Math.sqrt(good.length) : 0, n: good.length, key: 'mu', actual: nTrue });
    if (good.length >= 3) {
      const sxy = good.reduce((a, r) => a + r.RN * r.RpN, 0); const sxx = good.reduce((a, r) => a + r.RN * r.RN, 0);
      out.slopeMu = sxx / sxy;
      out.summary.push({ label: 'μ from the line of R′ against R through the origin (slope 1/μ)', value: out.slopeMu, unit: '', dp: 3, key: 'muSlope', actual: nTrue });
      const top = Math.max(...good.map((r) => r.RN)) * 1.05; const k = sxy / sxx;
      out.rr = [{ name: 'R′ against R', points: good.map((r) => [r2(r.RN), r2(r.RpN)]), line: [[0, 0], [r2(top), r2(k * top)]] }];
    }
    out.spread = [{ name: 'μ from each reading', points: good.map((r) => [r.trial, r4(r.muN)]), connect: false }];
  }
  const count = (re) => rows.filter((r) => re.test(r.note)).length;
  const n = { noPole: count(/no pole reading/), noAir: count(/no empty-mirror/), noImage: count(/no real image/), parallax: count(/parallax left/), side: count(/not over the centre/), unseen: count(/outside the beam/), bare: count(/did not cover/), thick: count(/not thin/), muLow: count(/not greater than 1/) };
  out.notes = n;
  out.flags = [
    n.noPole ? `${n.noPole} without a pole reading` : null, n.noAir ? `${n.noAir} without an empty-mirror reading` : null, n.noImage ? `${n.noImage} where no image of the tip was found` : null,
    n.parallax ? `${n.parallax} with parallax left between the tip and its image` : null, n.side ? `${n.side} with the tip not over the centre of the mirror` : null,
    n.bare ? `${n.bare} with the liquid not covering the whole mirror` : null, n.thick ? `${n.thick} with a layer that was not thin` : null,
    out.muSd !== null && out.mu && out.muSd / out.mu > 0.02 ? 'the values of μ differ by more than the readings can explain' : null,
  ].filter(Boolean);
  return out;
}

/* ── The bench ───────────────────────────────────────────────────────────────────────────────────────────────────── */

export function createMirrorStandBench() {
  // clamp: what the stand's scale shows at the clamp's index line (the tip is `clamp − z0 − ci − pole0` above the pole); slide: what the pointer on the
  // stand's slide shows (the middle of the mirror is at the hidden d.cen on it).
  const parts = (s) => ({ mirrorId: s.mirrorId, liquidId: s.liquidId, depth: s.depth, needleH: s.clamp - s.d.z0 - s.d.ci, pole0: s.d.pole[s.mirrorId], tipY: s.slide - s.d.cen });
  const geom = (s) => geomOf(parts(s));
  const coverOf = (mirrorId) => coverDepth(MIRRORS[mirrorId].R, MIRRORS[mirrorId].ap);
  const derive = (s) => { const g = geom(s); return { vw: view(g), pin: parallax(g), rays: s.showRays ? raysOf(g) : null, covered: g.covered, tipH: g.h }; };
  const sign = (rng) => (rng() < 0.5 ? -1 : 1);
  const INITIAL = (rng) => {
    const d = { pole: { a: r2(0.9 + 1.2 * rng()), b: r2(0.9 + 1.2 * rng()), c: r2(0.9 + 1.2 * rng()) }, z0: r2(sign(rng) * (0.12 + 0.25 * rng())), ci: r2(sign(rng) * (0.05 + 0.12 * rng())), cen: r2(10.2 + 1.6 * rng()) };
    return { mirrorId: 'c', liquidId: 'water', depth: 0, d, clamp: r2(d.pole.c + d.z0 + d.ci + 36), slide: r2(d.cen + sign(rng) * (0.45 + 0.7 * rng())), showRays: false, message: null, acts: 0, revealed: false };
  };
  let rng = mulberry32(SEED);
  return create((set, get) => {
    const upd = (fn) => set((s) => {
      const patch = fn(s) ?? {}; const { message, ...rest } = patch;
      return { ...rest, ...derive({ ...s, ...rest }), acts: s.acts + 1, message: message ? { ...message, at: s.acts + 1 } : null };
    });
    /** The lowest reading the clamp can have: the tip resting on the pole of the empty mirror, or on the free surface of the liquid. */
    const floorMark = (s, depth = s.depth, mirrorId = s.mirrorId) => s.d.pole[mirrorId] + s.d.z0 + s.d.ci + (depth > 0 ? depth + 0.05 : 0);
    const book = (log, liquidId) => ({ rows: rowsOf(log).filter((r) => r.liquidId === liquidId), analysis: analyse(log, liquidId) });
    const addEntry = (s, e) => { const log = [...s.log, { id: s.log.length, ...e }]; return { log, ...book(log, s.liquidId) }; };
    const init = INITIAL(rng);
    return {
      ...init, ...derive(init), log: [], rows: [], analysis: analyse([], 'water'), bench: 0,
      tick: () => {},
      setMirror: (id) => upd((s) => (MIRRORS[id] ? { mirrorId: id, depth: 0, clamp: r2(Math.max(s.clamp, floorMark(s, 0, id))), message: { key: 'mirror', tone: 'info', title: `${MIRRORS[id].label} is on the stand`, detail: `The maker's label says f ≈ ${MIRRORS[id].fLabel} cm: its radius of curvature is what you are to find. The dish is empty.` } } : null)),
      setLiquid: (id) => upd((s) => (LIQUIDS[id] ? { liquidId: id, depth: 0, ...book(s.log, id), message: { key: 'liquid', tone: 'info', title: `${LIQUIDS[id].label} is in the bottle`, detail: 'The mirror has been emptied and wiped dry.' } } : null)),
      setClamp: (x) => upd((s) => {
        const want = Number(x); const lo = floorMark(s); const v = r2(clamp(want, lo, TOP));
        return want < lo - 1e-9 ? { clamp: v, message: { key: 'rest', tone: 'info', title: s.depth > 0 ? 'The tip is at the surface of the liquid' : 'The tip is resting on the mirror', detail: 'The needle cannot go lower.' } } : { clamp: v };
      }),
      setSlide: (x) => upd(() => ({ slide: r2(clamp(Number(x), SLIDE[0], SLIDE[1])) })),
      nudge: (which, dx) => { const s = get(); if (which === 'slide') get().setSlide(s.slide + dx); else get().setClamp(s.clamp + dx); },
      setShowRays: (v) => upd(() => ({ showRays: v === true || v === 'on' })),
      pour: () => upd((s) => {
        if (s.depth >= MAX_DEPTH - 1e-9) return { message: { key: 'full', tone: 'warn', title: 'The dish is full', detail: 'Any more would run over the ring. Pour some out.' } };
        const depth = r2(Math.min(MAX_DEPTH, s.depth + POUR)); const cover = coverOf(s.mirrorId); const lift = Math.max(s.clamp, floorMark(s, depth));
        return {
          depth, clamp: r2(lift),
          message: { key: 'pour', tone: depth < cover ? 'warn' : depth > THIN ? 'warn' : 'info', title: `${LIQUIDS[s.liquidId].label}: ${layerWord(depth, cover)}`,
            detail: `${depth < cover ? 'Part of the mirror is still bare. Pour a little more: it must cover the whole reflecting surface, and no more than that.' : depth > THIN ? 'This is deeper than a thin layer: the formula assumes the liquid is thin beside the radius.' : 'Enough to cover the whole mirror, and thin.'}${lift > s.clamp + 1e-9 ? ' The needle was lifted clear of the surface.' : ''}` },
        };
      }),
      pourOut: () => upd((s) => (s.depth <= 0 ? { message: { key: 'dry', tone: 'info', title: 'The mirror is already empty', detail: 'There is nothing to pour out.' } } : { depth: 0, message: { key: 'poured-out', tone: 'info', title: 'Liquid poured out and the mirror wiped dry', detail: 'Measure R again with the empty mirror before the next set with liquid.' } })),

      /** The tip touches the pole of the empty mirror: the stand's reading there is the zero that R and R′ are measured from. */
      notePole: () => upd((s) => {
        if (s.depth > 0) return { message: { key: 'pole-wet', tone: 'warn', title: 'The pole is under the liquid', detail: 'Pour it out first: the zero is the tip touching the pole of the empty mirror.' } };
        if (s.tipH > TOUCH) return { message: { key: 'pole-far', tone: 'warn', title: 'The tip is not touching the pole', detail: 'Lower the needle until its tip just touches the mirror at the middle, then note the reading.' } };
        const r = readScale(s.clamp, rng);
        return { ...addEntry(s, { kind: 'pole', mirrorId: s.mirrorId, r }), message: { key: 'pole', tone: 'ok', title: `Pole reading ${f2(r)} noted`, detail: 'R and R′ will be the readings at coincidence less this one: the scale’s zero error cancels.' } };
      }),
      /** The tip and the tip of its image seem to coincide with no parallax: note the stand's reading (with the empty mirror: R; with liquid in: R′). */
      noteCoincidence: () => upd((s) => {
        const g = geom(s); const vw = s.vw; const wet = s.depth > 0;
        const flags = {
          noImage: !vw.real, parallax: vw.real && Math.abs(vw.gap) > SEE_PAR, side: vw.real && Math.abs(vw.off) > SEE_SIDE, unseen: vw.real && !s.pin.seen[0],
          bare: wet && s.depth < coverOf(s.mirrorId) - 1e-9, thick: wet && s.depth > THIN,
        };
        const r = readScale(s.clamp, rng); const L = LIQUIDS[s.liquidId];
        let patch = addEntry(s, { kind: 'coincide', mirrorId: s.mirrorId, liquidId: s.liquidId, depth: s.depth, r, flags, hTrue: r3(g.h) });
        if (wet && L.evap > 0) patch = { ...patch, depth: r2(Math.max(0, s.depth - L.evap)) };      // a volatile liquid goes on evaporating while the next reading is taken
        const bad = [
          flags.noImage ? 'there is no image of the tip at all at this height' : null, flags.parallax ? 'the tip seems to move against its image: it is not at the centre of curvature yet' : null,
          flags.side ? 'the tip and its image are side by side: the stand is not over the centre of the mirror' : null, flags.unseen ? 'your eye is outside the beam' : null,
          flags.bare ? 'the liquid does not cover the whole mirror, so the tip has two images' : null, flags.thick ? 'the layer is not thin' : null,
        ].filter(Boolean);
        const what = wet ? 'R′ (with liquid)' : 'R (empty mirror)';
        const evap = wet && L.evap > 0 ? ` ${L.label} is evaporating: the layer is thinner by the next reading.` : '';
        return {
          ...patch,
          message: bad.length
            ? { key: 'reading-flagged', tone: 'warn', title: `Noted ${f2(r)} for ${what} — but the reading is not good`, detail: `${bad[0][0].toUpperCase()}${bad[0].slice(1)}${bad[1] ? `; ${bad[1]}` : ''}. Look at the note in the notebook.${evap}` }
            : { key: wet ? 'reading-liquid' : 'reading-air', tone: 'ok', title: `Noted ${f2(r)} for ${what}`, detail: `${wet ? 'A line goes into the table once the pole and the empty-mirror readings are there too. Pour out and repeat for another set.' : 'Now pour in the liquid, a little at a time, and find the new coincidence height.'}${evap}` },
        };
      }),
      clearRows: () => upd((s) => { const log = s.log.filter((e) => !(e.kind === 'coincide' && e.liquidId === s.liquidId && e.depth > 0)); return { log, ...book(log, s.liquidId) }; }),
      reveal: () => upd((s) => (s.analysis.nGood >= 3 ? { revealed: true } : { message: { key: 'reveal-early', tone: 'warn', title: 'Record at least three good sets first', detail: 'The true values are shown once there is something to compare.' } })),
      peek: () => { const s = get(); return { ...geom(s), vw: s.vw, pin: s.pin, d: s.d, mark: s.clamp, cover: coverOf(s.mirrorId) }; },
      reset: () => { rng = mulberry32(SEED); const b = INITIAL(rng); set((s) => ({ ...b, ...derive(b), log: s.log, ...book(s.log, b.liquidId), bench: s.bench + 1 })); },
    };
  });
}
export { PIN_SEEN };
