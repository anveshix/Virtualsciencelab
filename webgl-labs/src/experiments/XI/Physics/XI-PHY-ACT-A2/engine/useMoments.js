import { createStation } from '../../../../../shared/station/createStation.js';
import { CFG, advance, analyse, drawHidden, freshBench, level, readLoop, readRow } from './moments.js';

export const station = createStation({
  code: CFG.code, seed: 0x9a42, hidden: drawHidden, fresh: freshBench, analyse, read: readRow, sub: 0.005,
  step: (s, dt) => advance(s, dt),
  extend: ({ get, act, say }) => ({
    setKnife: (knife) => act({ knife: +knife.toFixed(1) }),
    setUnknownAt: (xu) => act({ xu, which: 'unknown' }),
    setKnownAt: (xk) => act({ xk, which: 'known' }),
    setKnown: (knownG) => act({ knownG }),
    setHang: (hang) => act({ hang }),
    setWhich: (which) => act({ which }),
    nudge: (d) => { const s = get(); const key = s.which === 'knife' ? 'knife' : s.which === 'unknown' ? 'xu' : 'xk'; act({ [key]: +Math.max(0, Math.min(100, s[key] + d)).toFixed(1) }); },
    noteCg: () => {
      const s = get();
      if (s.hang !== 'none') { act(); say('bare', 'warn', 'Take the loads off first', 'The centre of gravity is where the bare rule balances.'); return; }
      if (!level(s)) { act(); say('tilt', 'warn', 'The bare rule is not level yet', 'Slide the knife edge until it lies flat.'); return; }
      const cg = readLoop(s.knife, s.eye); act({ cgNoted: cg }); say('cg', 'ok', `The bare rule balances at ${cg.toFixed(1)} cm`, 'Keep the knife edge there.');
    },
  }),
});
export const useMoments = station.useStore;
