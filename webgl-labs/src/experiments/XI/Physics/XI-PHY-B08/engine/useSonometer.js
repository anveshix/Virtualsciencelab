/**
 * The store of XI-PHY-B08: the sonometer bench of `shared/sonometer`, with a fork as the driver and the law-of-length notebook. Seven slotted weights of 0.5 kg and a hanger of 0.5 kg
 * (the sheet's loads run to 4 kg), the forks of the set, the three wires; the bridge, the rider, the pulley and the eye are the student's.
 */
import { createSonometerBench } from '../../../../../shared/sonometer/createSonometerBench.js';
import { analyseLength, EMPTY } from './lawOfLength.js';

export const bench = createSonometerBench({
  code: 'XI-PHY-B08', seed: 0x5b08, drive: 'fork', hangerKg: 0.5, weightKg: 0.5, maxWeights: 7, defaultWeights: 1, defaultSpan: 0.2, analyse: analyseLength, empty: EMPTY,
});
export const useSonometer = bench.useStore;
export const { drive: driveMachine, rider: riderMachine, wire: wireMachine, reseed } = bench;
