/**
 * The store of XI-PHY-B09: the sonometer bench of `shared/sonometer` with a fork as the driver and the law-of-tension notebook. A hanger of 0.5 kg and fifteen slotted weights of 0.5 kg (the
 * sheet's loads run to 8 kg), the forks of the set, the three wires; the load, the bridge, the rider, the pulley, the mass written down and the eye are the student's.
 */
import { createSonometerBench } from '../../../../../shared/sonometer/createSonometerBench.js';
import { analyseTension, EMPTY } from './lawOfTension.js';

export const bench = createSonometerBench({
  code: 'XI-PHY-B09', seed: 0x5b09, drive: 'fork', hangerKg: 0.5, weightKg: 0.5, maxWeights: 15, defaultWeights: 1, defaultSpan: 0.2, analyse: analyseTension, empty: EMPTY,
});
export const useSonometerTension = bench.useStore;
export const { drive: driveMachine, rider: riderMachine, wire: wireMachine, reseed } = bench;
