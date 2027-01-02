/**
 * XII-PHY-B01 — the concave mirror, u–v method. The rays, the bench, the card, the pin and the notebook are the shared optics kit's;
 * this file is the bench's identity and its store.
 */
import { createOpticalBench } from '../../../../../shared/optics/createOpticalBench.js';

export const CFG = {
  code: 'XII-PHY-B01',
  title: 'Concave mirror: u, v and the focal length',
  subtitle: 'CBSE Class XII · Ray optics · put the lamp at several distances, catch the real image, correct for the uprights’ index errors, and get f from uv/(u+v) and from the graph',
  camera: { position: [2.2, 2.3, 5.9], fov: 36, target: [0.15, 0.98, 0], min: 1.8, max: 11, polar: [0.4, Math.PI / 2.02] },
};

export const useConcaveMirror = createOpticalBench();
