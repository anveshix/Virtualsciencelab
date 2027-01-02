import { createPinBench } from '../../../../../shared/pinbench/createPinBench.js';

export const station = createPinBench({ code: 'XII-PHY-ACT-B4', kind: 'slab', seed: 0x5ab4 });
export const useLab = station.useStore;
