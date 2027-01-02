/** The interface for XII-CHE-J02, as data — the shared permanganate interface on this lab's store. */
import { makePermanganateSpec } from '../../../../shared/permanganate/makePermanganateSpec.jsx';
import { CFG, useKmno4Mohr, ENGINE } from './engine/kmno4Mohr.js';
import { PermanganateBench } from './three/PermanganateBench.jsx';

export const spec = makePermanganateSpec(CFG, useKmno4Mohr, ENGINE, PermanganateBench);
export default spec;
