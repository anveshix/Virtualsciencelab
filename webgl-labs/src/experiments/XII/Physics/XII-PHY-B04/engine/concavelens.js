/**
 * XII-PHY-B04 — the concave lens by the virtual-object method. The glass, the rays and the notebook are the lens bench's (shared/lensbench); this file is the
 * bench's identity and its store.
 */
import { createConcaveLensBench } from '../../../../../shared/lensbench/createConcaveLensBench.js';

export const CFG = {
  code: 'XII-PHY-B04',
  title: 'Concave lens: focal length with a convex lens',
  subtitle: 'CBSE Class XII · Ray optics · a convex lens makes a real image I₁; put the concave lens in front of it, so that I₁ is its virtual object; find the new image, correct for the index errors, and get a negative f and the power',
  camera: { position: [1.2, 3.5, 12.6], fov: 36, target: [1.1, 0.8, 0], min: 1.8, max: 20, polar: [0.4, Math.PI / 2.02] },
};

export const useConcaveLens = createConcaveLensBench();
