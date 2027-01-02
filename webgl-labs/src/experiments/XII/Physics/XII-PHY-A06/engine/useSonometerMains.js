/**
 * The store of XII-PHY-A06: the sonometer bench of `shared/sonometer` with the mains as the driver — through a step-down transformer (or, if the student is careless, straight from the 230 V),
 * a horseshoe magnet or an electromagnet, a rheostat — and the notebook of the mains frequency. A hanger of 0.25 kg and eleven slotted weights of 0.25 kg (the sheet's loads run to 3 kg); the
 * wires are the brass one and the steel (soft-iron) one. The divisor the student writes the answer with is theirs.
 */
import { createSonometerBench } from '../../../../../shared/sonometer/createSonometerBench.js';
import { analyseMains, EMPTY } from './acMains.js';

const DIVISORS = [1, 2];
export const bench = createSonometerBench({
  code: 'XII-PHY-A06', seed: 0xa606, drive: 'mains', hangerKg: 0.25, weightKg: 0.25, maxWeights: 11, wires: ['brass', 'steel'], defaultWire: 'brass', defaultWeights: 1, defaultSpan: 0.4,
  analyse: analyseMains, empty: EMPTY, fresh: () => ({ amps: 1, count: 'both' }),
  extend: ({ set, get }) => ({
    /** What the driven frequency is divided by to give the mains': the student's call. */
    mult: 1,
    setMult: (v) => { const n = Number(v); if (DIVISORS.includes(n)) { set((s) => ({ mult: n, acts: s.acts + 1, message: null })); get().renew(); } },
  }),
});
export const useSonometerMains = bench.useStore;
export const { drive: driveMachine, rider: riderMachine, wire: wireMachine, reseed } = bench;
