/** The store of the image-formation bench: the candle and the draught as machines, the element, the rail, two rules' worth of cursors, claims, readings and the notebook. */
import { createStation, parallaxOf } from '../../../../../shared/station/createStation.js';
import { CARD } from '../../../../../shared/imaging/physics.js';
import { EDGE, FIRST, LIMITS, RANGE, analyse, amplitude, claimText, flick, itemOf, look, region, seen, wrongClaims } from './bench.js';

const CANDLE = { initial: 'out', states: { out: { on: { LIGHT: 'lit' } }, lit: { on: { SNUFF: 'out' } } } };
const AIR = { initial: 'still', states: { still: { on: { FAN: 'draught' } }, draught: { on: { SHUT: 'still' } } } };
export const CANDLE_BASE = 0.8;                       // cm: where the foot of the flame stands on the little ruler beside the candle
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
const round = (v, lc) => +(Math.round(v / lc) * lc).toFixed(3);
const blankReads = () => ({ u: null, v: null, iT: null, iB: null, oT: null, oB: null });
const blankClaim = () => ({ kind: null, orient: null, size: null });
const sg = (rnd) => (rnd() < 0.5 ? -1 : 1);

/** Where the flame's ends are on a ruler of its own: the flame itself at this instant. */
export const flameNow = (s) => s.hidden.ho * (1 + flick(s.t, amplitude(s.air)));
/** The cursor's position on the ruler it moves on, in cm. */
export const cursorCm = (s, which = s.which) => ((which === 'T' ? s.curT : s.curB) / 1000) * RANGE[s.measure === 'ho' ? 'ho' : 'hi'];
/** The picture on the card, as its ends on the card's ruler (cm from the bottom edge), at this instant. */
export function pictureEnds(s) {
  const V = look(s); if (!V.card) return null;
  const c = CARD.h / 2 + (V.card.y - V.yCard); const half = (Math.abs(V.card.scale) * flameNow(s)) / 2;
  return { top: c + half, base: c - half, centre: c, half };
}

export const station = createStation({
  code: 'XII-PHY-ACT-B6', seed: 0xb6b6, speed: 1, machines: { candle: CANDLE, air: AIR },
  hidden: (rnd) => ({ ho: 1.95 + 0.4 * rnd(), du: sg(rnd) * (0.2 + 0.25 * rnd()), dv: sg(rnd) * (0.2 + 0.25 * rnd()), ly: sg(rnd) * (0.5 + 0.5 * rnd()), sy: sg(rnd) * (0.4 + 0.5 * rnd()) }),
  fresh: () => ({ element: 'lens', item: 'f15', u: 45, v: 25, room: 'lit', ruler: 0.1, from: 'centre', measure: 'u', which: 'T', curT: 600, curB: 300, lensH: 0, screenH: 0, reads: blankReads(), claim: blankClaim() }),
  analyse,
  read: (s) => {
    if (s.candle !== 'lit') return { refuse: ['unlit', 'The candle is not lit', 'Light it first; there is nothing to make an image of.'] };
    const V = look(s);
    if (!V.img.real) return { refuse: ['blank', 'There is no picture on the card to measure', V.img.virtual ? 'The screen stays blank here: the image is virtual, on the same side as the flame. Look through the lens and use “Note a virtual image”; a blank is not a reading of zero.' : 'At the focus the light leaves parallel and comes together nowhere. Move the flame.'] };
    if (!seen(s, V)) return { refuse: ['nopic', V.onCard === false ? 'The picture is off the card' : 'The card shows only a glow', V.onCard === false ? 'The flame, the lens and the card are not at one height: bring them level.' : 'Slide the card until the flame’s picture is sharp.'] };
    const r = s.reads; const need = [[r.u, 'u'], [r.v, 'v'], [r.iT && r.iB, 'the top and the bottom of the flame’s picture'], [r.oT && r.oB, 'the top and the bottom of the flame itself']].filter(([x]) => !x).map(([, n]) => n);
    if (need.length) return { refuse: ['unread', 'Still to read', `${need.join('; ')}.`] };
    if (!s.claim.kind || !s.claim.orient || !s.claim.size) return { refuse: ['noclaim', 'Say what the image is first', 'Real or virtual, erect or inverted, enlarged, the same size or diminished: write down what you see on the card.'] };
    const ho = +(r.oT.v - r.oB.v).toFixed(3); const hi = +(r.iT.v - r.iB.v).toFixed(3);
    if (ho <= 0 || hi <= 0) return { refuse: ['order', 'A top is not above its bottom', 'Read the two cursors again.'] };
    const mark = itemOf(s).mark; const T = { kind: 'real', orient: V.nature.orient, m: V.img.real.m };
    const m = +(hi / ho).toFixed(3); const f = +((r.u.v * r.v.v) / (r.u.v + r.v.v)).toFixed(2);
    return { row: {
      n: s.rows.length + 1, element: s.element, item: s.item, u: r.u.v, v: r.v.v, ho, hi, m, f, virtual: false, claim: s.claim, claimed: claimText(s.claim),
      truth: { lit: s.room === 'lit', draught: s.air === 'draught', edge: Boolean(r.u.edge || r.v.edge), unsharp: V.sigma - V.sharp > 0.05, clipped: Boolean(V.clipped), off: Math.abs(V.off) > 1.5, wrong: wrongClaims(s.claim, T), region: region(r.u.v, mark), u: V.u, v: V.v, vBest: V.img.real.v, m: V.img.real.m },
    } };
  },
  extend: ({ get, act, say, fsm }) => {
    const reset = (patch) => act({ ...patch, reads: { ...blankReads(), oT: get().reads.oT, oB: get().reads.oB }, claim: blankClaim() });
    const put = (key, entry) => act({ reads: { ...get().reads, [key]: entry } });
    const entry = (s, cm) => ({ v: round(cm + parallaxOf(s.eye, 0.4 * s.ruler), s.ruler), lc: s.ruler, edge: s.from === 'edge' });
    const take = (s, m, w) => {
      const key = m === 'ho' ? `o${w}` : `i${w}`; put(key, entry(s, cursorCm(s, w)));
    };
    return {
      setElement: (element) => reset({ element, item: FIRST[element] }), setItem: (item) => reset({ item }),
      setU: (u) => reset({ u: clamp(+Number(u).toFixed(2), LIMITS.u) }), setV: (v) => reset({ v: clamp(+Number(v).toFixed(2), LIMITS.v) }),
      nudgeU: (d) => reset({ u: clamp(+(get().u + d).toFixed(2), LIMITS.u) }), nudgeV: (d) => reset({ v: clamp(+(get().v + d).toFixed(2), LIMITS.v) }),
      setLensH: (lensH) => reset({ lensH: +Number(lensH).toFixed(2) }), setScreenH: (screenH) => reset({ screenH: +Number(screenH).toFixed(2) }),
      setRoom: (room) => act({ room }), setRuler: (ruler) => act({ ruler }), setFrom: (from) => act({ from }),
      setMeasure: (measure) => act({ measure }), setWhich: (which) => act({ which }), setCurT: (curT) => act({ curT }), setCurB: (curB) => act({ curB }),
      setClaim: (key, value) => act({ claim: { ...get().claim, [key]: value } }),
      setKind: (v) => get().setClaim('kind', v), setOrient: (v) => get().setClaim('orient', v), setSize: (v) => get().setClaim('size', v),
      light: () => { if (fsm.candle.send('LIGHT')) { act(); say('lit', 'ok', 'The candle is lit', 'Keep paper, hair and sleeves away from it.'); } else act(); },
      snuff: () => { if (fsm.candle.send('SNUFF')) { act(); say('snuffed', 'muted', 'The candle is out', ''); } else act(); },
      setAir: (air) => { fsm.air.send(air === 'draught' ? 'FAN' : 'SHUT'); act(); },
      /** What a student sees of the set-up at trial settings: for the robot and the tests, never for the screen. */
      sees: (patch = {}) => { const s = { ...get(), ...patch }; const V = look(s); return { V, ends: pictureEnds(s), flame: flameNow(s), lit: s.candle === 'lit' }; },
      readIt: () => {
        const s = get(); const m = s.measure;
        if (m === 'u' || m === 'v') put(m, entry(s, s[m] + (s.from === 'edge' ? EDGE : 0))); else take(s, m, s.which);
      },
      readBoth: () => { const s = get(); if (s.measure === 'u' || s.measure === 'v') { get().readIt(); return; } take(s, s.measure, 'T'); take(get(), s.measure, 'B'); },
      observeVirtual: () => {
        const s = get(); const V = look(s);
        if (s.candle !== 'lit') { act(); say('unlit', 'warn', 'The candle is not lit', 'Light it first.'); return; }
        if (!V.img.virtual) { act(); say('novirt', 'warn', 'There is no virtual image here', V.img.real ? 'The light is coming together on the far side: the picture is real, and the card catches it.' : 'At the focus the light leaves parallel: no image at all.'); return; }
        if (!s.reads.u) { act(); say('unread', 'warn', 'Read u first', 'The distance from the flame to the lens goes in the notebook.'); return; }
        if (!s.claim.kind || !s.claim.orient || !s.claim.size) { act(); say('noclaim', 'warn', 'Say what the image is first', 'What do you see looking through the lens?'); return; }
        const mark = itemOf(s).mark; const T = { kind: 'virtual', orient: V.nature.orient, m: V.img.virtual.m };
        const row = { n: s.rows.length + 1, element: s.element, item: s.item, u: s.reads.u.v, v: null, ho: null, hi: null, m: null, f: null, virtual: true, claim: s.claim, claimed: claimText(s.claim),
          truth: { lit: s.room === 'lit', draught: s.air === 'draught', edge: Boolean(s.reads.u.edge), unsharp: false, clipped: false, off: false, wrong: wrongClaims(s.claim, T), region: region(s.reads.u.v, mark), u: V.u, m: V.img.virtual.m, vBest: V.img.virtual.v } };
        const rows = [...s.rows, row]; act({ rows, analysis: analyse(rows, get()), claim: blankClaim() }); say('recorded', 'ok', 'Noted: a virtual image', 'There is no v to write for it.');
      },
    };
  },
});
export const useLab = station.useStore;
