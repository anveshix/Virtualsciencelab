import { createStation } from '../../../../../shared/station/createStation.js';
import { DRAG_MACHINE } from '../../../../../shared/station/drag.js';
import { CFG, SURFACES, advance, analyse, bodyKg, drawHidden, freshBench, panGrams, panKg, readRow } from './rolling.js';

export const station = createStation({
  code: CFG.code, seed: 0x9a41, hidden: drawHidden, fresh: freshBench, analyse, read: readRow, sub: 0.005, machines: { motion: DRAG_MACHINE },
  step: (s, dt, { fsm }) => { const { patch, event } = advance(s, dt); if (event) fsm.motion.send(event); return patch; },
  extend: ({ get, act, say, fsm }) => {
    const moved = { lastSlide: null };
    const back = () => { fsm.motion.send('BRING_BACK'); act({ x: 0, v: 0, a: 0, ...moved }); };
    return {
      addWeight: (g) => { const s = get(); if (panGrams(s) + g > 300) { act(); say('full', 'warn', 'The pan is full', 'Take some weights out first.'); return; } act({ pan: [...s.pan, g], jerk: Math.min(0.2, g / 200), jerkT: 0.25, ...moved }); },
      removeWeight: () => { const s = get(); if (s.pan.length) act({ pan: s.pan.slice(0, -1), ...moved }); },
      emptyPan: () => act({ pan: [], ...moved }),
      setLoads: (loads) => act({ loads, ...moved }),
      setSurface: (surface) => { back(); act({ surface }); say('surface', 'info', `The plane is now ${SURFACES[surface].label}`, ''); },
      setMode: (mode) => { back(); act({ mode }); say('mode', 'info', mode === 'rolls' ? 'The roller turns freely' : 'A pin locks the roller: it will slide', ''); },
      setScrew: (screw) => act({ screw }),
      setPulley: (pulleyH) => act({ pulleyH }),
      tap: () => act({ tapT: 0.35 }),
      bringBack: () => { back(); say('back', 'info', 'The roller is back at the start', ''); },
      weigh: () => { const s = get(); const r = (kg, d = 10) => Math.round(kg * 1000 * d) / d; const w = { roller: r(bodyKg({ ...s, loads: 0 })), pan: r(panKg({ ...s, pan: [] }), 100) }; act({ weighed: w }); say('weighed', 'ok', `Roller ${w.roller.toFixed(1)} g, pan ${w.pan.toFixed(2)} g`, ''); },
    };
  },
});
export const useRolling = station.useStore;
