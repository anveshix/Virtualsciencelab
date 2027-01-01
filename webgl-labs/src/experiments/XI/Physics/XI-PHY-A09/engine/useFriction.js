import { createStation } from '../../../../../shared/station/createStation.js';
import { CFG, advance, analyse, blockKg, drawHidden, freshBench, panGrams, panKg, readRow } from './friction.js';

const MOTION = {
  initial: 'rest',
  states: {
    rest: { on: { BREAK: 'sliding' } },
    sliding: { on: { SETTLE: 'rest', HIT: 'blocked' } },
    blocked: { on: { BRING_BACK: 'rest' } },
  },
  on: { BRING_BACK: 'rest' },
};

export const station = createStation({
  code: CFG.code, seed: 0x9a09, hidden: drawHidden, fresh: freshBench, analyse, read: readRow, sub: 0.005, machines: { motion: MOTION },
  step: (s, dt, { fsm }) => { const { patch, event } = advance(s, dt); if (event) fsm.motion.send(event); return patch; },
  extend: ({ set, get, act, say, fsm }) => {
    const moved = { lastSlide: null };
    return {
      addWeight: (g) => { const s = get(); const total = panGrams(s) + g; if (total > 400) { act(); say('full', 'warn', 'The pan is full', 'Take some weights out first.'); return; } act({ pan: [...s.pan, g], jerk: Math.min(0.28, g / 160), jerkT: 0.3, ...moved }); },
      removeWeight: () => { const s = get(); if (s.pan.length) act({ pan: s.pan.slice(0, -1), ...moved }); },
      emptyPan: () => act({ pan: [], ...moved }),
      setLoads: (n) => act({ loads: n, ...moved }),
      setFace: (face) => act({ face, ...moved }),
      setScrew: (screw) => act({ screw }),
      setPulley: (pulleyH) => act({ pulleyH }),
      tap: () => { act({ tapT: 0.35 }); if (get().motion === 'rest') say('tapped', 'muted', 'Tapped', 'A gentle tap frees a block that is all but ready to go.'); },
      bringBack: () => { fsm.motion.send('BRING_BACK'); act({ x: 0, v: 0, a: 0, lastSlide: null }); say('back', 'info', 'The block is back at the start', 'Take weights out of the pan before you let it go again if it was running away.'); },
      wipe: () => { act({ wiped: true }); say('wiped', 'ok', 'The plank is wiped clean and dry', ''); },
      weigh: () => { const s = get(); const r = (kg) => Math.round(kg * 10000) / 10; const w = { block: r(blockKg({ ...s, loads: 0 })), pan: r(panKg({ ...s, pan: [] })) }; act({ weighed: w }); say('weighed', 'ok', `Block ${w.block.toFixed(1)} g, pan ${w.pan.toFixed(1)} g`, 'Loads and weights are as marked.'); },
    };
  },
});
export const useFriction = station.useStore;
