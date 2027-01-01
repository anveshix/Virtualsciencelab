import { createCalorimetry } from '../../../../../shared/calorimetry/createCalorimetry.js';

export const station = createCalorimetry({ code: 'XII-CHE-C02', mode: 'neutralisation', seed: 0x12c2 });
export const useLab = station.useStore;
