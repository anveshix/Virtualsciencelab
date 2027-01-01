import { createChroma } from '../../../../../shared/chromatography/createChroma.js';

export const station = createChroma({ code: 'XII-CHE-E01', sample: 'spinach', seed: 0x12e1 });
export const useLab = station.useStore;
