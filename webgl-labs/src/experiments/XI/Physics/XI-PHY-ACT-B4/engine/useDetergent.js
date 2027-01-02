import { createCapillary } from '../../../../../shared/capillary/createCapillary.js';

export const TUBES = { t02: 0.02, t035: 0.035, t05: 0.05, t08: 0.08 };                          // marked bore radius, cm
export const detergent = createCapillary({ code: 'XI-PHY-ACT-B4', seed: 0x9ac4, tubes: TUBES, start: 't035', mode: 'detergent' });
export const useDetergent = detergent.useStore;
