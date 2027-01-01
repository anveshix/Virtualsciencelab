import { createClock } from '../../../../../shared/clock/createClock.js';

export const station = createClock({ code: 'XII-CHE-B01', kind: 'thio', seed: 0x12b1 });
export const useLab = station.useStore;
