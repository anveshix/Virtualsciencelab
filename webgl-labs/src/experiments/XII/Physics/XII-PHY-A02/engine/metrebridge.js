/**
 * XII-PHY-A02 — what is on the bench, and what a student's notebook comes to. Pure.
 *
 * The bench is the bridge kit's (shared/bridge) with a wire on a board as the unknown, and the screw gauge and board scale of the wire kit (shared/circuit/wireKit).
 */
import { WIRES, UNITS_PER_M, CLAMP_HALF, analyseGaugeLength } from '../../../../../shared/circuit/wireKit.js';
import { BRIDGE_PARTS, analyseBalance, EMPTY_BALANCE } from '../../../../../shared/bridge/bridgeKit.js';

export const CFG = {
  code: 'XII-PHY-A02',
  title: 'Metre bridge',
  subtitle: 'Find the null, interchange, then the wire’s diameter and length: ρ from your own notebook',
  camera: { position: [0.15, 5.0, 5.4], fov: 42, target: [0.1, 0, 0.0], min: 2.4, max: 11, polar: [0.25, 1.4] },
};

export const DEFS = [
  BRIDGE_PARTS.bat, BRIDGE_PARTS.key, BRIDGE_PARTS.box, BRIDGE_PARTS.br, BRIDGE_PARTS.g,
  { id: 'w', kind: 'specimen', name: 'Wire on the board', at: [0.95, 0.95], wires: WIRES, span: 2 * CLAMP_HALF, upm: UNITS_PER_M },
];

export const EMPTY_ANALYSIS = { ...EMPTY_BALANCE, Dmm: NaN, dD: NaN, nD: 0, zeroG: NaN, L: NaN, dL: NaN, rho: NaN, drho: NaN };

/** S from the balance rows, D from the gauge, L from the board, and ρ = S π D² / 4L — from the student's notebook alone. */
export function analyse(nb, which) {
  const b = analyseBalance(nb.rows.filter((r) => r.unknown === which), 'l against R');
  const gl = analyseGaugeLength(nb, which);
  const flags = [...b.flags, ...gl.flags];
  if (nb.zeroRows.some((z) => z.current)) flags.push('A galvanometer “rest” was read with current flowing: it is not the rest.');
  if (b.used && !nb.zeroRows.length) flags.push('The rest position of the galvanometer needle was not noted with the plug out: a null is where the needle comes back to its rest, which may not be the middle mark.');
  const { Dmm, dD, L, dL } = gl;
  const rho = (b.S * Math.PI * (Dmm / 1000) ** 2) / (4 * (L / 1000));
  const drho = rho * Math.hypot(b.dS / b.S || 0, (2 * dD) / Dmm || 0, dL / L || 0);
  return { ...b, ...gl, flags, rho, drho };
}
