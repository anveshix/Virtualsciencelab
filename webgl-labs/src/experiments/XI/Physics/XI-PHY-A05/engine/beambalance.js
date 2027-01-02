/**
 * XI-PHY-A05 — mass by a beam balance. The beam's mechanics (the damped torsional oscillator, its stops, the friction of the knife
 * edges), the weights and bodies, the air, the draughts and the notebook are the shared beam kit's; this file is the bench's identity
 * and its store.
 */
import { createBeamBalance } from '../../../../../shared/beam/createBeamBalance.js';

export const CFG = {
  code: 'XI-PHY-A05',
  title: 'Beam balance: mass of two objects',
  subtitle: 'CBSE Class XI · Measurement · level it, find the zero from the pointer’s turning points, weigh to a milligram, and learn what the balance is really comparing',
  camera: { position: [0.1, 3.7, 10.4], fov: 34, target: [0.1, 1.95, 0.7], min: 4.5, max: 18, polar: [0.6, Math.PI / 2.02] },
};

export const useBeamBalance = createBeamBalance();
