/** The interface for XII-CHE-J01, as data — the shared permanganate interface on this lab's store. */
import { makePermanganateSpec } from '../../../../shared/permanganate/makePermanganateSpec.jsx';
import { CFG, useKmno4Oxalic, ENGINE } from './engine/kmno4Oxalic.js';
import { PermanganateBench } from './three/PermanganateBench.jsx';

export const spec = makePermanganateSpec(CFG, useKmno4Oxalic, ENGINE, PermanganateBench);
export default spec;
