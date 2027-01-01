import { createChroma } from '../../../../../shared/chromatography/createChroma.js';

export const station = createChroma({ code: 'XII-CHE-E02', sample: 'copperIron', seed: 0x12e2 });
export const useLab = station.useStore;
