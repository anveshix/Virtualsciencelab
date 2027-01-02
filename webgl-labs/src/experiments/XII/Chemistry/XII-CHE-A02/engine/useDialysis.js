import { createStation, parallaxOf } from '../../../../../shared/station/createStation.js';
import { BAGS, C0, MEMBRANES, advance, analyse, titreMl } from './dialysis.js';

const BAG = { initial: 'filled', states: { filled: { on: { LOWER: 'immersed' } }, immersed: { on: { NEW: 'filled' } } } };
export const LC = { c01: 0.1, c005: 0.05, c002: 0.02 };
const blank = { Cin: C0, Cout: 0, escaped: 0, runS: 0, bare: 0, coagulated: false, sample: null, torch: false };

export const station = createStation({
  code: 'XII-CHE-A02', seed: 0x12a2, sub: 10, speed: 60, analyse, machines: { bagState: BAG },
  fresh: () => ({ membrane: 'parchment', bag: 'medium', water: 'beaker', stirred: true, temp: 25, scale: 'c005', ...blank }),
  step: (s, dt) => advance(s, dt),
  read: (s, { g, set }) => {
    if (!s.sample) return { refuse: ['nosample', 'Titrate a sample first', 'Draw 1 mL from the bag and run silver nitrate into it.'] };
    const lc = LC[s.scale];
    const titre = +(Math.round((s.sample.titre + parallaxOf(s.eye, lc) + g() * lc * 0.25) / lc) * lc).toFixed(2);
    const insideMm = +(titre * 2).toFixed(2); const sampled = s.sample;
    set({ sample: null });
    return {
      row: {
        n: s.rows.length + 1, timeMin: +sampled.timeMin.toFixed(1), titre, insideMm, lnC: +Math.log(Math.max(insideMm, lc)).toFixed(3), removedPct: +(100 * (1 - insideMm / C0)).toFixed(1),
        set: `${s.membrane}/${s.bag}/${s.temp}`, truth: sampled.truth,
      },
    };
  },
  extend: ({ get, act, say, fsm }) => {
    const renew = (patch = {}) => { if (fsm.bagState.matches('immersed')) fsm.bagState.send('NEW'); act({ ...patch, ...blank }); };
    return {
      setMembrane: (membrane) => renew({ membrane }), setBag: (bag) => renew({ bag }), newBag: () => { renew(); say('new', 'muted', 'A fresh bag of sol, rinsed outside', ''); },
      setWater: (water) => act({ water }), setStirred: (stirred) => act({ stirred }), setTemp: (temp) => act({ temp }), setScale: (scale) => act({ scale }),
      lower: () => { if (!fsm.bagState.send('LOWER')) { act(); say('in', 'muted', 'The bag is already in the water', ''); return; } act({ runS: 0 }); say('lowered', 'info', 'Bag in, stopwatch started', 'Sample at intervals; change the water as you go.'); },
      freshWater: () => { act({ Cout: 0 }); say('water', 'ok', 'Fresh distilled water', ''); },
      torchOn: () => { act({ torch: !get().torch }); },
      titrate: () => {
        const s = get();
        if (s.bagState !== 'immersed') { act(); say('early', 'muted', 'Lower the bag first', ''); return; }
        act({ sample: { titre: titreMl(s.Cin), timeMin: s.runS / 60, truth: { stale: s.Cout > 0.15 * s.Cin && s.Cout > 0.05, torn: Boolean(MEMBRANES[s.membrane].torn), coagulated: s.coagulated } } });
        say('titrated', 'info', 'Brick-red end point reached', 'Read the burette and record it.');
      },
    };
  },
});
export const useDialysis = station.useStore;
export { BAGS };
