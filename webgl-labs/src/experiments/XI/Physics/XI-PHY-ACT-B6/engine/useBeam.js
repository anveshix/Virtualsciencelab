import { createStation } from '../../../../../shared/station/createStation.js';
import { CFG, advance, analyse, drawHidden, freshBench, readMm, readRow, settledBeam, zeroKey } from './beam.js';

export const station = createStation({
  code: CFG.code, seed: 0x9ab6, hidden: drawHidden, fresh: freshBench, analyse, read: readRow, sub: 0.002,
  step: (s, dt) => advance(s, dt),
  extend: ({ get, act, say, g }) => ({
    setLoad: (load) => act({ load }),
    setSpan: (span) => act({ span, y: 0, vy: 0 }),
    setArr: (arr) => act({ arr, y: 0, vy: 0, load: 0 }),
    noteZero: () => {
      const s = get();
      if (s.load) { act(); say('loaded', 'warn', 'Take the load off first', 'The unloaded reading is the scale on its own.'); return; }
      if (!settledBeam(s)) { act(); say('ringing', 'warn', 'The scale is still moving', 'Wait for the pointer to settle.'); return; }
      const z = readMm(s, g() * 0.05); act({ zeros: { ...s.zeros, [zeroKey(s)]: z } }); say('zero', 'ok', `Unloaded reading noted: ${z.toFixed(1)} mm`, '');
    },
    measureB: () => { const b = Math.round((get().hidden.b + g() * 0.05) * 10) / 10; act({ mb: b }); say('mb', 'ok', `Breadth (callipers): ${b.toFixed(1)} mm`, ''); },
    measureD: () => { const d = Math.round((get().hidden.d + g() * 0.01) * 100) / 100; act({ md: d }); say('md', 'ok', `Thickness (screw gauge): ${d.toFixed(2)} mm`, ''); },
  }),
});
export const useBeam = station.useStore;
