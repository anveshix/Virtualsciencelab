import { createCapillary } from '../../../../../shared/capillary/createCapillary.js';

export const TUBES = { t1: 0.025, t2: 0.035, t3: 0.05, t4: 0.071 };                             // marked bore radius, cm
export const rise = createCapillary({ code: 'XI-PHY-B04', seed: 0x9ab4, tubes: TUBES, start: 't2', mode: 'liquid' });
export const useRise = rise.useStore;
