/** The store of the travelling-microscope bench: the carriage and its screw, the stage (bare, slab on, powder on), three readings at each of three points. */
import { createStation, parallaxOf } from '../../../../../shared/station/createStation.js';
import { CENTRE, LAYERS, MICRO, TOP, analyse, follow, lowest, readVernier, view } from './microscope.js';

const SETUP = { initial: 'bare', states: { bare: { on: { PLACE: 'covered' } }, covered: { on: { DUST: 'dusted', LIFT: 'bare' } }, dusted: { on: { LIFT: 'bare' } } } };
const OBJECTIVE = { initial: 'clean', states: { clean: { on: { BUMP: 'marked' } }, marked: {} } };
const blank = () => ({ 1: { a: null, b: null, c: null, pw: 'light' }, 2: { a: null, b: null, c: null, pw: 'light' }, 3: { a: null, b: null, c: null, pw: 'light' } });
const WHY = {
  a: 'The cross is under the slab now. What you can focus on is its image: read that as “the cross seen through the slab”, or lift the slab off.',
  b: 'There is no slab on the cross yet.',
  c: 'There is no lycopodium on the slab yet.',
};

export const station = createStation({
  code: 'XII-PHY-B06', seed: 0x5b06, speed: 0, machines: { setup: SETUP, objective: OBJECTIVE },
  hidden: (rnd, g) => ({ W: 3.2 + 0.6 * rnd(), zc: [g() * 0.0012, g() * 0.0012, g() * 0.0012], slack: 0.003 + 0.002 * rnd() }),
  fresh: () => ({ slab: 'crown10', micro: 'lc001', powder: 'light', point: 2, c: 8, s: 8, step: 0.1, dir: 0, target: 'a', lens: 0, reads: blank(), offs: blank() }),
  analyse,
  read: (s, { set }) => {
    const r = s.reads[s.point]; const o = s.offs[s.point];
    if (r.a === null || r.b === null || r.c === null) return { refuse: ['noreads', 'Read all three first', 'The cross alone, the cross seen through the slab and the powder on top: three readings at the same point.'] };
    const real = +(r.c - r.a).toFixed(4); const apparent = +(r.c - r.b).toFixed(4); const ok = r.a < r.b && r.b < r.c;
    const row = {
      n: s.rows.length + 1, point: s.point, R1: r.a, R2: r.b, R3: r.c, real, apparent, mu: ok ? +(real / apparent).toFixed(3) : '—', ok, set: s.slab, micro: s.micro,
      truth: { blur: Math.max(o.a, o.b, o.c) > CENTRE.blur, heavy: r.pw === 'heavy', marked: s.objective === 'marked' },
    };
    set({ reads: { ...s.reads, [s.point]: { a: null, b: null, c: null, pw: 'light' } }, offs: { ...s.offs, [s.point]: { a: 0, b: 0, c: 0 } } });
    return { row };
  },
  extend: ({ get, act, say, fsm }) => {
    const swap = (patch) => { fsm.setup.send('LIFT'); act({ ...patch, reads: blank(), offs: blank() }); };
    const clearance = (s, setup) => s.c >= lowest({ ...s, setup });
    return {
      setSlab: (slab) => swap({ slab }), setMicro: (micro) => act({ micro }), setPowder: (powder) => act({ powder }),
      sees: () => ({ v: view(get()), c: get().c }),
      setPoint: (point) => act({ point }), setStep: (step) => act({ step }), setTarget: (target) => act({ target }), setLens: (lens) => act({ lens }),
      place: () => {
        const s = get();
        if (s.setup !== 'bare') { act(); say('place', 'muted', 'The slab is already on the cross', 'Lift it off to read the cross alone.'); return; }
        if (!clearance(s, 'covered')) { act(); say('clearance', 'warn', 'The objective is in the way', 'Wind the microscope up before laying the slab on.'); return; }
        fsm.setup.send('PLACE'); act(); say('placed', 'ok', 'Slab laid over the crosses', 'Wind up until the cross seen through it is sharp.');
      },
      dust: () => {
        const s = get();
        if (s.setup === 'bare') { act(); say('dust', 'muted', 'Lay the slab on first', ''); return; }
        if (s.setup === 'dusted') { act(); say('dust', 'muted', 'The slab is already dusted', 'Lift it off to wipe the powder away.'); return; }
        if (!clearance(s, 'dusted')) { act(); say('clearance', 'warn', 'The objective is in the way', 'Wind the microscope up before dusting.'); return; }
        fsm.setup.send('DUST'); act(); say('dusted', 'ok', `Lycopodium dusted on the top face (${s.powder})`, 'Focus on the grains.');
      },
      lift: () => {
        if (!fsm.setup.send('LIFT')) { act(); say('lift', 'muted', 'There is no slab on the stage', ''); return; }
        act(); say('lifted', 'ok', 'Slab lifted off and the powder brushed away', 'The cross is on the bare paper again.');
      },
      move: (dir) => {
        const s = get(); let screw = Math.min(TOP, s.s + dir * s.step);
        let c = follow(s.c, screw, s.hidden.slack); const lim = lowest(s); let bump = false;
        if (c < lim) { c = lim; screw = Math.max(screw, lim); bump = true; }
        act({ s: screw, c, dir });
        if (bump) { fsm.objective.send('BUMP'); say('bump', 'warn', 'The objective has touched the glass', 'Wind it back up. A front lens that has met glass is marked for good.'); }
      },
      readIt: () => {
        const s = get(); const L = s.target; const v = view(s);
        if (!v[L].here) { act(); say('nolayer', 'muted', WHY[L], ''); return; }
        const r = readVernier(s, parallaxOf(s.eye, MICRO[s.micro].par));
        const p = s.point;
        act({ reads: { ...s.reads, [p]: { ...s.reads[p], [L]: r.cm, ...(L === 'c' ? { pw: s.powder } : {}) } }, offs: { ...s.offs, [p]: { ...s.offs[p], [L]: v[L].off } } });
        say('read', 'ok', `${LAYERS[L][0].toUpperCase()}${LAYERS[L].slice(1)}: ${r.cm.toFixed(MICRO[s.micro].dp)} cm`, 'Record the set when you have all three at this point.');
      },
    };
  },
});
export const useLab = station.useStore;
