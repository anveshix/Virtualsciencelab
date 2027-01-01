import { createStation } from '../../../../../shared/station/createStation.js';
import { DRAG_MACHINE } from '../../../../../shared/station/drag.js';
import { CFG, advance, analyse, drawHidden, freshBench, panGrams, panKg, readRow } from './incline.js';

export const station = createStation({
  code: CFG.code, seed: 0x9a10, hidden: drawHidden, fresh: freshBench, analyse, read: readRow, sub: 0.005, machines: { motion: DRAG_MACHINE },
  step: (s, dt, { fsm }) => { const { patch, event } = advance(s, dt); if (event) fsm.motion.send(event); return patch; },
  extend: ({ get, act, say, fsm }) => {
    const moved = { lastRoll: null };
    const back = () => { fsm.motion.send('BRING_BACK'); act({ held: true, x: 0, v: 0, a: 0, ...moved }); };
    return {
      addWeight: (g) => { const s = get(); if (panGrams(s) + g > 400) { act(); say('full', 'warn', 'The pan is full', 'Take some weights out first.'); return; } act({ pan: [...s.pan, g], jerk: Math.min(0.2, g / 300), jerkT: 0.3, ...moved }); },
      removeWeight: () => { const s = get(); if (s.pan.length) act({ pan: s.pan.slice(0, -1), ...moved }); },
      emptyPan: () => act({ pan: [], ...moved }),
      setAngle: (angle) => act({ angle, ...moved }),
      setScrew: (screw) => act({ screw }),
      setHeld: (held) => { act({ held, ...(held ? { v: 0, a: 0 } : {}) }); if (held && get().motion === 'sliding') fsm.motion.send('SETTLE'); },
      setThread: (thread) => act({ thread }),
      setHand: (v) => get().setHeld(v === 'held'),
      tap: () => { act({ tapT: 0.35 }); say('tapped', 'muted', 'Tapped', 'A tap frees the roller from what little friction holds it, so the balance shows.'); },
      bringBack: () => { back(); say('back', 'info', 'The roller is back at the middle of the plank, held', 'Set the weights, then let go.'); },
      weigh: () => { const s = get(); const w = { pan: Math.round(panKg({ ...s, pan: [] }) * 10000) / 10 }; act({ weighed: w }); say('weighed', 'ok', `The pan weighs ${w.pan.toFixed(1)} g`, 'The weights are as marked.'); },
    };
  },
});
export const useIncline = station.useStore;
