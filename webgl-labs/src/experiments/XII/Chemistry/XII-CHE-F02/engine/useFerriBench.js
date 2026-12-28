/** The XII-CHE-F02 bench: one store, one machine, one set of derived readings, built once for the lab. */
import { createFerri } from './useFerri.js';

const bench = createFerri();
export const useFerriBench = bench.useStore;
export const MACHINE = bench.machine;
export const ENGINE = bench.engine;
export { createFerri };
