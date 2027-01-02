import { createPinBench } from '../../../../../shared/pinbench/createPinBench.js';

export const station = createPinBench({ code: 'XII-PHY-B05', kind: 'prism', seed: 0x5b05 });
export const useLab = station.useStore;
