/**
 * XII-PHY-B03 — the convex lens, u–v method. The rays, the bench, the card, the pin and the notebook are the shared optics kit's, and the glass is the
 * lens bench's tracer; this file is the bench's identity and its store.
 */
import { createOpticalBench } from '../../../../../shared/optics/createOpticalBench.js';
import { LENS_ELEMENT } from '../../../../../shared/lensbench/lenselement.js';

export const CFG = {
  code: 'XII-PHY-B03',
  title: 'Convex lens: u, v and the focal length',
  subtitle: 'CBSE Class XII · Ray optics · put the lamp at several distances from the lens, catch the real image, correct for the uprights’ index errors, and get f from uv/(u+v), from the u–v curve and from the 1/u–1/v graph',
  camera: { position: [1.2, 3.5, 12.6], fov: 36, target: [1.1, 0.8, 0], min: 1.8, max: 20, polar: [0.4, Math.PI / 2.02] },
};

export const useConvexLens = createOpticalBench(LENS_ELEMENT);
