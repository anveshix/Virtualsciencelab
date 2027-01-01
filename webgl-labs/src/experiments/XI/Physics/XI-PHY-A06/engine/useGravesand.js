import { createStation } from '../../../../../shared/station/createStation.js';
import { CFG, advance, analyse, drawHidden, freshBench, readRow, settled, status, threadAngles } from './gravesand.js';

const nudge = (rnd) => (rnd() - 0.5) * 2 * 0.018;

export const station = createStation({
  code: CFG.code, seed: 0x9a06, hidden: drawHidden, fresh: freshBench, analyse, read: readRow, sub: 0.02,
  step: (s, dt) => advance(s, dt),
  extend: ({ get, set, act, say, rnd, g }) => {
    const disturb = (patch) => act({ ...patch, epsP: nudge(rnd), epsQ: nudge(rnd), marks: null });
    return {
      setP: (P) => disturb({ P }),
      setQ: (Q) => disturb({ Q }),
      pull: () => { disturb({ kx: (rnd() - 0.5) * 0.2, ky: rnd() * 0.15 }); say('pulled', 'muted', 'You pulled the knot and let it go', 'Does it come back to the same place?'); },
      tap: () => { const s = get(); act({ epsP: s.epsP * 0.12, epsQ: s.epsQ * 0.12, tapped: true }); say('tapped', 'muted', 'Tapped', 'The knot works loose from the pulleys’ friction.'); },
      setMirror: (mirror) => act({ mirror, marks: null }),
      mark: () => {
        const s = get();
        if (status(s) !== 'balanced' || !settled(s)) { act(); say('moving', 'warn', 'The knot is still moving', 'Wait until it stops before you mark the threads.'); return; }
        const { alpha, beta } = threadAngles(s); const mirrored = s.mirror === 'on';
        const noise = mirrored ? s.hidden.mirrorNoise : s.hidden.roughNoise; const bias = mirrored ? 0 : (s.eye === 'left' ? -1.2 : s.eye === 'right' ? 1.2 : 0.7);
        act({ marks: { alpha: alpha + g() * noise + bias, beta: beta + g() * noise + bias, mirror: mirrored, tapped: Math.abs(s.epsP) < 0.003 && Math.abs(s.epsQ) < 0.003 } });
        say('marked', 'ok', 'Thread directions marked on the paper', 'Now measure the angle between the two marks.');
      },
      weigh: () => { const s = get(); const w = Math.round(s.hidden.W + g() * 0.8); act({ balance: w }); set({ analysis: analyse(get().rows, get()) }); say('weighed', 'info', `The spring balance reads ${w} gwt`, ''); },
    };
  },
});
export const useGravesand = station.useStore;
