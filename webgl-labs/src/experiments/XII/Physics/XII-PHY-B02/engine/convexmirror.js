/**
 * XII-PHY-B02 — the convex mirror, found with an auxiliary convex lens. The rays, the bench, the pins and the notebook are the lens-bench kit's;
 * this file is the bench's identity and its store.
 */
import { createAuxLensBench } from '../../../../../shared/lensbench/createAuxLensBench.js';

export const CFG = {
  code: 'XII-PHY-B02',
  title: 'Convex mirror: its focal length with a convex lens',
  subtitle: 'CBSE Class XII · Ray optics · find the lens’s image of a pin, slide the convex mirror in until the image comes back on the pin, and the pole is then R from the image',
  camera: { position: [0.65, 4.2, 9.8], fov: 36, target: [0.65, 0.75, 0], min: 2.2, max: 16, polar: [0.4, Math.PI / 2.02] },
};

export const useConvexMirror = createAuxLensBench();
