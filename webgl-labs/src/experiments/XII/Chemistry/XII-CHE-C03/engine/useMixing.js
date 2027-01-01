import { createCalorimetry } from '../../../../../shared/calorimetry/createCalorimetry.js';

export const station = createCalorimetry({ code: 'XII-CHE-C03', mode: 'mixing', seed: 0x12c3 });
export const useLab = station.useStore;
