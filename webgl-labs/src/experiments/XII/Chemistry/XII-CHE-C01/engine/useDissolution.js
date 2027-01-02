import { createCalorimetry } from '../../../../../shared/calorimetry/createCalorimetry.js';

export const station = createCalorimetry({ code: 'XII-CHE-C01', mode: 'dissolution', seed: 0x12c1 });
export const useLab = station.useStore;
