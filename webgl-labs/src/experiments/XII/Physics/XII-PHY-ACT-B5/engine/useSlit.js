/** The store of the single-slit bench: source, slit, screen distance, room light, a ruler and two cursors, readings and the notebook. */
import { createStation, parallaxOf } from '../../../../../shared/station/createStation.js';
import { SLITS, analyse, cursorAt, frame, lambdaNm, profile, rounded, visibility } from './slit.js';

const cfgOf = (s) => `${s.source}|${s.slit}|${s.dist}`;

export const station = createStation({
  code: 'XII-PHY-ACT-B5', seed: 0xb5b5, speed: 0, machines: {},
  hidden: (rnd, g) => ({ x0: 120 + 40 * rnd(), dz: (rnd() - 0.5) * 0.02, trim: { red: 3 * g(), green: 1 * g(), blue: 2 * g(), sodium: 0 } }),
  fresh: () => ({ source: 'red', slit: 'a010', dist: 1.5, room: 'lit', ruler: 0.5, which: 'L', curL: 350, curR: 650, reads: { L: null, R: null } }),
  analyse,
  read: (s, { set }) => {
    const { L, R } = s.reads;
    if (!L || !R) return { refuse: ['noreads', 'Read both cursors first', 'Read the ruler at the left and at the right cursor, one after the other.'] };
    if (L.cfg !== R.cfg) return { refuse: ['mixed', 'The two readings are from different set-ups', 'Read both cursors again with the slit, colour and distance you have now.'] };
    if (R.v <= L.v) return { refuse: ['order', 'The right-hand reading is not to the right of the left-hand one', 'Read them again.'] };
    const [source, slit, dist] = L.cfg.split('|'); const fr = frame(s, { source, slit, dist: Number(dist) });
    const w = +(R.v - L.v).toFixed(3); const a = SLITS[slit].nominal; const D = Number(dist);
    const wTrue = 2 * fr.y1; const lc = L.lc;
    set({ reads: { L: null, R: null } });
    return { row: {
      n: s.rows.length + 1, source, a, D, L: L.v, R: R.v, w, lam: +lambdaNm(w, a, D).toFixed(1),
      truth: { off: Math.abs(w - wTrue) / wTrue > 0.08 + (Math.SQRT2 * lc) / 2 / wTrue, stray: visibility(source, L.room) < 1.3, coarse: (Math.SQRT2 * lc) / w > 0.05 },
    } };
  },
  extend: ({ get, act, say }) => {
    const drop = (patch) => act({ ...patch, reads: { L: null, R: null } });
    return {
      setSource: (source) => drop({ source }), setSlit: (slit) => drop({ slit }), setDist: (dist) => drop({ dist }), setRoom: (room) => act({ room }), setRuler: (ruler) => act({ ruler }),
      setWhich: (which) => act({ which }), setCurL: (curL) => act({ curL }), setCurR: (curR) => act({ curR }),
      sees: () => { const s = get(); const fr = frame(s); return { profile: profile(s), span: fr.span, xl: fr.xl, x0: fr.x0 }; },
      readIt: () => {
        const s = get(); const w = s.which; const x = cursorAt(s, w);
        const v = rounded(x + parallaxOf(s.eye, 0.4 * s.ruler), s.ruler);
        act({ reads: { ...s.reads, [w]: { v, cfg: cfgOf(s), lc: s.ruler, room: s.room } } });
        say('read', 'ok', `${w === 'L' ? 'Left' : 'Right'} cursor at ${v.toFixed(s.ruler < 0.5 ? 1 : s.ruler < 1 ? 2 : 0)} mm on the ruler`, 'Read the other one, then record.');
      },
    };
  },
});
export const useLab = station.useStore;
