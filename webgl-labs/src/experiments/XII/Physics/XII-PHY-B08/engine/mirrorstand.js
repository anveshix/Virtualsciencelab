/**
 * XII-PHY-B08 — the refractive index of a liquid with a concave mirror. The light, the stand and the notebook are the needle stand's (shared/needlestand); this
 * file is the bench's identity and its store.
 */
import { createMirrorStandBench } from '../../../../../shared/needlestand/createMirrorStandBench.js';

export const CFG = {
  code: 'XII-PHY-B08',
  title: 'Refractive index of a liquid with a concave mirror',
  subtitle: 'CBSE Class XII · Ray optics · a needle over a concave mirror: find the centre of curvature by self-coincidence, pour in a thin layer of liquid, find the apparent one, and μ = R/R′',
  camera: { position: [2.9, 2.1, 5.0], fov: 36, target: [-0.5, 1.25, 0], min: 1.6, max: 14, polar: [0.35, Math.PI / 2.02] },
};

export const useMirrorStand = createMirrorStandBench();
