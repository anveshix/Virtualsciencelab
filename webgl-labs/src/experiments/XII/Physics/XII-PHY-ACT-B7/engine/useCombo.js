/** The store of the lens-combination bench: the holder (loose or seated, a machine), the pair and its gap, the window or the tree, the card, the rule, readings and the notebook. */
import { createStation, parallaxOf } from '../../../../../shared/station/createStation.js';
import { LIMITS, SHELF, analyse, look, seen } from './combo.js';

const MOUNT = { initial: 'loose', states: { loose: { on: { SEAT: 'seated' } }, seated: { on: { LOOSEN: 'loose' } } } };
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
const round = (v, lc) => +(Math.round(v / lc) * lc).toFixed(3);
const sg = (rnd) => (rnd() < 0.5 ? -1 : 1);

export const station = createStation({
  code: 'XII-PHY-ACT-B7', seed: 0xb7b7, speed: 0, machines: { mount: MOUNT },
  hidden: (rnd) => ({ dec: 0.9 + 0.3 * rnd(), dv: sg(rnd) * (0.1 + 0.2 * rnd()), D: { window: 780 + 400 * rnd(), tree: 5500 + 2500 * rnd() } }),
  fresh: () => ({ a: 'c15', b: 'c20', gap: 0, target: 8.57, object: 'window', v: 10, ruler: 0.2, reads: { v: null } }),
  analyse,
  read: (s) => {
    const r = s.reads.v; const V = look(s);
    if (!V.real) return { refuse: ['noimage', 'This pair makes no real picture', 'The combination is a diverging one (or nearly flat): the card stays blank wherever it is. The powers must add to something positive.'] };
    if (!seen(V)) return { refuse: ['glow', 'The card shows only a glow', 'Slide the card to where the window’s picture comes together.'] };
    if (!r) return { refuse: ['unread', 'Read the rule first', 'The distance from the lenses to the card goes in the notebook.'] };
    const F = r.v; const lc = r.lc; const D = V.D;
    return { row: {
      n: s.rows.length + 1, a: s.a, b: s.b, aLabel: SHELF[s.a].label, bLabel: SHELF[s.b].label, F, P: +(100 / F).toFixed(2), d: s.gap, mounted: s.mount === 'seated', object: s.object,
      truth: { loose: s.mount !== 'seated', near: F / D > 0.03, coarse: lc > 0.02 * F, gap: s.gap > 0.3, unsharp: V.mean - V.best > 0.015, D, Ftrue: V.real.v, dv: s.hidden.dv },
    } };
  },
  extend: ({ get, act, say, fsm, set }) => {
    const change = (patch) => { fsm.mount.send('LOOSEN'); act({ ...patch, reads: { v: null } }); };
    return {
      setA: (a) => change({ a }), setB: (b) => change({ b }), setGap: (gap) => change({ gap: +Number(gap).toFixed(2) }), setObject: (object) => change({ object }),
      seat: () => { if (fsm.mount.send('SEAT')) { act(); say('seated', 'ok', 'Lenses seated on one axis', 'They share an axis now: the picture is not smeared by aberration.'); } else act(); },
      setTarget: (target) => { act({ target }); set({ analysis: analyse(get().rows, get()) }); },
      setV: (v) => act({ v: clamp(+Number(v).toFixed(2), LIMITS.v), reads: { v: null } }), nudgeV: (d) => act({ v: clamp(+(get().v + d).toFixed(2), LIMITS.v), reads: { v: null } }),
      setRuler: (ruler) => act({ ruler }),
      sees: (patch = {}) => ({ V: look({ ...get(), ...patch }) }),
      readIt: () => { const s = get(); act({ reads: { v: { v: round(s.v + parallaxOf(s.eye, 0.4 * s.ruler), s.ruler), lc: s.ruler } } }); },
    };
  },
});
export const useLab = station.useStore;
