/** The XII-CHE-F01 bench: one store, one machine, one set of derived readings, built once for the lab. */
import { createMohr } from './useMohr.js';

const bench = createMohr();
export const useMohrBench = bench.useStore;
export const MACHINE = bench.machine;
export const ENGINE = bench.engine;
export { createMohr };
