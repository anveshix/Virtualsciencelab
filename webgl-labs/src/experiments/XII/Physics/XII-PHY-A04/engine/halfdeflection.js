/**
 * XII-PHY-A04 — what is on the bench: the galvanometer kit's parts (shared/galv), and the camera. Pure.
 *
 * The student wires a cell, key K1, the high-resistance box and a galvanometer in series; a low-resistance box and key K2 across the galvanometer. What the notebook comes to is
 * `analyseHalf` (shared/galv/galvKit.js), from the rows the student recorded.
 */
import { GALV_PARTS } from '../../../../../shared/galv/galvKit.js';

export const CFG = {
  code: 'XII-PHY-A04',
  title: 'Galvanometer: half-deflection',
  subtitle: 'The resistance of a galvanometer by half-deflection, and its figure of merit',
  camera: { position: [0.1, 4.7, 4.6], fov: 40, target: [0, 0, 0.1], min: 2.4, max: 11, polar: [0.25, 1.4] },
};

export const DEFS = [GALV_PARTS.cell, GALV_PARTS.k1, GALV_PARTS.rb, GALV_PARTS.g, GALV_PARTS.k2, GALV_PARTS.sb];
