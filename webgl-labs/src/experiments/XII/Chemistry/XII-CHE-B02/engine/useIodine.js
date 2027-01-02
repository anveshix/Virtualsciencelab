import { createClock } from '../../../../../shared/clock/createClock.js';

export const station = createClock({ code: 'XII-CHE-B02', kind: 'iodine', seed: 0x12b2 });
export const useLab = station.useStore;
