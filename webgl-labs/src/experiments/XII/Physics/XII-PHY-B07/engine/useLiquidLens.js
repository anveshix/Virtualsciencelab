/**
 * The store of XII-PHY-B07: the needle stand over a convex lens on a plane mirror (with drops of liquid under it), and the spherometer for the lens's faces. The state is the bench
 * as it stands; what the eye sees follows from tracing the light (liquidlens.js); the spherometer is the shared one. What the student keeps is what they read: the scale with the tip
 * on the mirror and on the top of the lens, at each coincidence, and the spherometer's own notebook; f₁, F, f₂, R and μ are worked out from those.
 */
import { create } from 'zustand';
import { mulberry32 } from '../../../../../shared/numerics.js';
import { readScale } from '../../../../../shared/optics/optics.js';
import { spheroSlice } from '../../../../../shared/measure/createSpherometer.js';
import { LENSES, LIQUIDS, SURFACES_OF, DROPS, MAX_V, DRY_SHARE, FACES, geom, view, parallax, raysOf, wetRadius, fullVolume, liftOf, rowsOf, analyse, radiiFromLog, trueF1 } from './liquidlens.js';

export const CFG = {
  code: 'XII-PHY-B07',
  title: 'Refractive index of a liquid: a convex lens and a plane mirror',
  subtitle: 'CBSE Class XII · Ray optics · find f₁ with a needle over a lens lying on a plane mirror, then F with a few drops of liquid under it, measure the face with a spherometer, and μ = 1 + R/|f₂|',
  camera: { position: [2.9, 2.1, 5.0], fov: 36, target: [-0.5, 1.25, 0], min: 1.6, max: 14, polar: [0.35, Math.PI / 2.02] },
};
export const SEED = 20270102;
export const TOUCH = 0.1;            // cm: the tip is touching when this near the surface
export const SEE_PAR = 0.25;         // cm: a tip this far from its image shows its parallax plainly
export const SEE_SIDE = 0.15;        // cm
export const TOP = 62;               // cm: the top of the stand's scale
export const SLIDE = [5.5, 16.5];    // cm: the slide's own scale
const r2 = (x) => Number(x.toFixed(2)); const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x)); const f2 = (x) => x.toFixed(2);

/** The patch of liquid in words (nobody reads a radius off a drop). */
export function patchWord(s) {
  if (s.V <= 0) return 'none';
  const L = LENSES[s.lensId]; const rs = wetRadius(L.faces[s.down], s.V, L.ap);
  if (s.V > fullVolume(L.faces[s.down], L.ap) + DROPS) return 'more than the gap holds: it has run out round the lens';
  return rs < 1.75 ? 'a small patch under the middle' : rs < L.ap - 0.1 ? 'spread over the part you look through' : 'spread to the rim';
}

const parts = (s) => ({ lensId: s.lensId, down: s.down, lensOn: s.lensOn, liquidId: s.liquidId, V: s.V, needleH: s.clamp - s.d.z0 - s.d.ci - s.d.mirror, tipY: s.slide - s.d.cen });
export const geomOf = (s) => geom(parts(s));
/** The lowest the clamp can go: the tip resting on the mirror, or on the top of the lens. */
export const floorMark = (s) => s.d.mirror + s.d.z0 + s.d.ci + geomOf(s).top;
const derive = (s) => { const g = geomOf(s); return { vw: view(g), pin: parallax(g), rays: s.showRays ? raysOf(g) : null, tipH: g.h, above: g.h - g.top }; };
const book = (s) => { const radii = radiiFromLog(s.sLog); return { radii, rows: rowsOf(s.log, radii).filter((r) => r.liquidId === s.liquidId), analysis: analyse(s.log, s.liquidId, radii) }; };

export function createLiquidLens({ seed = SEED } = {}) {
  const sign = (rng) => (rng() < 0.5 ? -1 : 1);
  const bench = (rng) => {
    const d = { mirror: r2(0.9 + 1.2 * rng()), z0: r2(sign(rng) * (0.12 + 0.25 * rng())), ci: r2(sign(rng) * (0.05 + 0.12 * rng())), cen: r2(10.2 + 1.6 * rng()) };
    return { station: 'stand', lensId: 'L20', down: 'a', lensOn: true, liquidId: 'water', V: 0, d, clamp: r2(d.mirror + d.z0 + d.ci + 34), slide: r2(d.cen + sign(rng) * (0.45 + 0.7 * rng())), showRays: false, surfaces: SURFACES_OF.L20 };
  };
  let rng = mulberry32(seed);
  const use = create((set, get) => {
    const sphero = spheroSlice(set, get, { keys: { log: 'sLog', analysis: 'sAnalysis' }, tag: (s) => ({ lensId: s.lensId, lensName: LENSES[s.lensId].label }) });
    /* The bench has its own of these three, which a fresh bench must not overwrite with the spherometer's. */
    for (const key of ['reveal', 'reset', 'peek']) delete sphero[key];
    const upd = (fn) => set((s) => {
      const patch = fn(s) ?? {}; const { message, ...rest } = patch;
      return { ...rest, ...derive({ ...s, ...rest }), acts: s.acts + 1, message: message ? { ...message, at: s.acts + 1 } : null };
    });
    const addEntry = (s, e) => ({ log: [...s.log, { id: s.log.length, ...e }] });
    const say = (key, tone, title, detail) => ({ message: { key, tone, title, detail } });
    const lift = (s, patch) => { const next = { ...s, ...patch }; return r2(Math.max(next.clamp, floorMark(next))); };            // the needle is raised clear of anything put under it
    const init = bench(rng);
    const start = { ...sphero, ...init, log: [], message: null, acts: 0, revealed: false };
    return {
      ...start, ...derive(start), ...book(start), tick: () => {},
      setStation: (v) => upd(() => ({ station: v })),
      setLens: (id) => upd((s) => (LENSES[id] ? { lensId: id, V: 0, surfaces: SURFACES_OF[id], surface: 'plane', y: 0, side: -1, paper: s.paper, clamp: lift(s, { lensId: id, V: 0 }), ...say('lens', 'info', `${LENSES[id].label} is on the bench`, `Its label says f ≈ ${LENSES[id].fLabel} cm. Its two faces are not quite alike. The mirror has been wiped dry.`) } : null)),
      setFace: (f) => upd((s) => (FACES[f] ? { down: f, V: 0, clamp: lift(s, { down: f, V: 0 }), ...say('face', 'info', `Face ${FACES[f]} is down on the mirror`, 'The liquid lens takes the shape of the face that lies on it, so this is the face whose radius you need. The mirror has been wiped.') } : null)),
      setLensOn: (v) => upd((s) => {
        const on = v === true || v === 'on';
        if (on === s.lensOn) return null;
        const patch = { lensOn: on, V: 0 };
        return { ...patch, clamp: lift(s, patch), ...say(on ? 'lens-on' : 'lens-off', 'info', on ? 'The lens is on the mirror' : 'The lens is lifted off', on ? 'Laid gently with its chosen face down.' : 'Only the dry mirror is under the needle now.') };
      }),
      setLiquid: (id) => upd((s) => (LIQUIDS[id] ? { liquidId: id, V: 0, clamp: lift(s, { liquidId: id, V: 0 }), ...say('liquid', 'info', `${LIQUIDS[id].label} is in the dropper`, 'The lens and mirror have been wiped dry.') } : null)),
      setClamp: (x) => upd((s) => {
        const want = Number(x); const lo = floorMark(s); const v = r2(clamp(want, lo, TOP));
        return want < lo - 1e-9 ? { clamp: v, ...say('rest', 'info', s.lensOn ? 'The tip is resting on the top of the lens' : 'The tip is resting on the mirror', 'The needle cannot go lower.') } : { clamp: v };
      }),
      setSlide: (x) => upd(() => ({ slide: r2(clamp(Number(x), SLIDE[0], SLIDE[1])) })),
      nudge: (which, dx) => { const s = get(); if (which === 'slide') get().setSlide(s.slide + dx); else get().setClamp(s.clamp + dx); },
      setShowRays: (v) => upd(() => ({ showRays: v === true || v === 'on' })),

      addDrops: () => upd((s) => {
        if (!s.lensOn) return say('drops-no-lens', 'warn', 'Put the lens on the mirror first', 'The drops go on the mirror and the lens is laid on them.');
        if (s.V >= MAX_V - 1e-9) return say('flooded', 'warn', 'The mirror is flooded', 'Wipe it and use a few drops.');
        const V = r2(Math.min(MAX_V, s.V + DROPS)); const word = patchWord({ ...s, V });
        const big = word.startsWith('more'); const small = word.startsWith('a small');
        return { V, clamp: lift(s, { V }), ...say('drops', big || small ? 'warn' : 'info', `${LIQUIDS[s.liquidId].label}: ${word}`, small ? 'The middle is wet but part of the light still crosses air, so you will see two images of the tip. Add a few drops more.' : big ? 'A film this thick floats the lens up and spoils the reading. Wipe it off.' : 'Lift, drop, and lay the lens back gently: the liquid fills the gap under it.') };
      }),
      wipe: () => upd((s) => (s.V <= 0 ? say('dry', 'info', 'Nothing to wipe', 'The mirror and the lens are dry.') : { V: 0, ...say('wiped', 'info', 'Mirror and lens wiped dry', 'Measure f₁ again if the lens has been moved.') })),

      /** The tip on the bare mirror: the zero from which heights above the mirror are measured. */
      noteMirror: () => upd((s) => {
        if (s.lensOn) return say('mirror-lens', 'warn', 'The lens is in the way', 'Lift the lens off and lower the tip onto the mirror.');
        if (s.above > TOUCH) return say('mirror-far', 'warn', 'The tip is not touching the mirror', 'Lower the needle until its tip just touches, then note the reading.');
        const r = readScale(s.clamp, rng);
        return { ...addEntry(s, { kind: 'mirror', r }), ...say('mirror', 'ok', `Mirror reading ${f2(r)} noted`, 'Heights are measured from this: the scale’s zero error cancels.') };
      }),
      /** The tip on the top of the dry lens. */
      noteTop: () => upd((s) => {
        if (!s.lensOn) return say('top-nolens', 'warn', 'There is no lens to touch', 'Put the lens on the mirror first.');
        if (s.V > 0) return say('top-wet', 'warn', 'Wipe the liquid off first', 'The top of the dry lens is the other zero.');
        if (s.above > TOUCH) return say('top-far', 'warn', 'The tip is not touching the lens', 'Lower the needle until its tip just touches the middle of the top face.');
        const r = readScale(s.clamp, rng);
        return { ...addEntry(s, { kind: 'top', lensId: s.lensId, down: s.down, r }), ...say('top', 'ok', `Lens-top reading ${f2(r)} noted`, 'With the mirror reading this gives the lens’s thickness, and the mean height.') };
      }),
      /** The tip and its image seem to coincide: note the reading (dry: for f₁; with liquid: for F). */
      noteCoincidence: () => upd((s) => {
        if (!s.lensOn) return say('coinc-nolens', 'warn', 'Put the lens back', 'A flat mirror alone forms an image behind itself, never on the needle.');
        const g = geomOf(s); const vw = s.vw; const wet = s.V > 0;
        const flags = { noImage: !vw.real, parallax: vw.real && Math.abs(vw.gap) > SEE_PAR, side: vw.real && Math.abs(vw.off) > SEE_SIDE, unseen: vw.real && !s.pin.seen[0], bare: wet && vw.share > DRY_SHARE, spilt: wet && liftOf(g.L, s.down, s.V) > 0 };
        const r = readScale(s.clamp, rng);
        let patch = addEntry(s, { kind: 'coincide', lensId: s.lensId, down: s.down, liquidId: s.liquidId, V: s.V, r, flags });
        const Lq = LIQUIDS[s.liquidId];
        if (wet && Lq.evap > 0) patch = { ...patch, V: r2(Math.max(0, s.V - Lq.evap)) };
        const bad = [
          flags.noImage ? 'there is no image of the tip at all at this height' : null, flags.parallax ? 'the tip still seems to move against its image' : null,
          flags.side ? 'the tip and its image are side by side: the stand is not over the middle' : null, flags.unseen ? 'your eye is outside the beam' : null,
          flags.bare ? 'the drops have not spread over the lens, so there are two images' : null, flags.spilt ? 'there is far too much liquid and the lens is floating' : null,
        ].filter(Boolean);
        const what = wet ? 'F (with the liquid)' : 'f₁ (the lens alone)';
        const evap = wet && Lq.evap > 0 ? ` ${Lq.label} is evaporating: there is a little less by the next reading.` : '';
        return {
          ...patch,
          ...(bad.length
            ? say('reading-flagged', 'warn', `Noted ${f2(r)} for ${what} — but the reading is not good`, `${bad[0][0].toUpperCase()}${bad[0].slice(1)}${bad[1] ? `; ${bad[1]}` : ''}.${evap}`)
            : say(wet ? 'reading-liquid' : 'reading-dry', 'ok', `Noted ${f2(r)} for ${what}`, `${wet ? 'Wipe, and repeat for another set.' : 'Now put a few drops under the lens and find the new height.'}${evap}`)),
        };
      }),
      clearRows: () => upd((s) => ({ log: s.log.filter((e) => !(e.kind === 'coincide' && e.liquidId === s.liquidId && e.V > 0)) })),
      reveal: () => upd((s) => (s.analysis.nGood >= 3 ? { revealed: true } : say('reveal-early', 'warn', 'Record at least three good sets first', 'The true values are shown once there is something to compare.'))),
      truth: () => { const s = get(); const L = LENSES[s.lensId]; return { lens: L, f1: trueF1(L), n: LIQUIDS[s.liquidId].n, radii: L.faces }; },
      peek: () => { const s = get(); return { ...geomOf(s), vw: s.vw, pin: s.pin, d: s.d }; },
      reset: () => { rng = mulberry32(seed); const b = bench(rng); set((s) => { const next = { ...s, ...sphero, ...b, sLog: s.sLog, sAnalysis: s.sAnalysis, log: s.log, message: null, revealed: false }; return { ...next, ...derive(next), ...book(next) }; }); },
    };
  });
  /* The notebook is worked out again whenever anything it rests on changes: a new reading of either kind, or the liquid. */
  use.subscribe((s, prev) => { if (s.log !== prev.log || s.sLog !== prev.sLog || s.liquidId !== prev.liquidId) use.setState(book(s)); });
  return use;
}

export const useLiquidLens = createLiquidLens();
