/** A Venturi tube with two standpipes (or a mercury U-tube). Pure. Q in cm³/s, levels in mm, pressures in Pa. */
import { parallaxOf } from '../../../../../shared/station/createStation.js';

export const CFG = {
  code: 'XI-PHY-ACT-B7', g: 9.81, rho: 997, rhoHg: 13534, wideCm2: 3.14, head: 250, collectSeconds: 10,
  camera: { position: [0, 1.35, 4.2], fov: 40, target: [0, 0.82, 0], min: 1, max: 8 },
};
export const THROATS = { t100: { label: '1.0 cm²', a: 1.0 }, t060: { label: '0.6 cm²', a: 0.6 }, t035: { label: '0.35 cm²', a: 0.35 }, t020: { label: '0.2 cm²', a: 0.2 }, tNone: { label: 'none', a: 3.14 } };
export const VALVE = Array.from({ length: 21 }, (_, i) => i * 2);

export const drawHidden = (rnd) => ({ k: 0.02 + rnd() * 0.03, valve: 0.96 + rnd() * 0.08, bubble: (rnd() < 0.5 ? -1 : 1) * (4 + rnd() * 5) });
export const freshBench = () => ({ throat: 't035', opening: 0, manometer: 'water', hw: CFG.head, ht: CFG.head, bubble: true, volume: 0, collected: null });

export const flow = (s) => s.opening * s.hidden.valve;                                   // the flow the valve actually passes
export const velocity = (q, areaCm2) => (q * 1e-6) / (areaCm2 * 1e-4);
export function pressureDrop(s, q = flow(s)) {
  const v1 = velocity(q, CFG.wideCm2); const v2 = velocity(q, THROATS[s.throat].a);
  return 0.5 * CFG.rho * (v2 * v2 - v1 * v1) * (1 + s.hidden.k) + (THROATS[s.throat].a < CFG.wideCm2 ? 0.01 * q : 0);
}
export const reynolds = (s) => (CFG.rho * velocity(flow(s), THROATS[s.throat].a) * 2 * Math.sqrt(THROATS[s.throat].a / Math.PI) / 100) / 1.002e-3;
/** Where the two water surfaces are heading (mm). */
export function targets(s) {
  const q = flow(s); const dp = pressureDrop(s, q);
  if (s.manometer === 'mercury') { const h = (dp / ((CFG.rhoHg - CFG.rho) * CFG.g)) * 1000; return { hw: 100 - h / 2, ht: 100 + h / 2 + (s.bubble ? s.hidden.bubble / 13 : 0) }; }
  const hw = CFG.head - 1.1 * q; const ht = hw - (dp / (CFG.rho * CFG.g)) * 1000 + (s.bubble ? s.hidden.bubble : 0);
  return { hw, ht: Math.max(-8, ht) };
}
export const airDrawn = (s) => s.manometer === 'water' && targets(s).ht <= 2;
export const settledLevels = (s) => { const t = targets(s); return Math.abs(t.hw - s.hw) < 0.7 && Math.abs(t.ht - s.ht) < 0.7; };
/** Turbulent flow makes the surfaces flicker. */
const flicker = (s, phase) => (reynolds(s) > 4000 ? 0.012 * Math.abs(targets(s).hw - targets(s).ht) * (Math.sin(9.1 * s.t + phase) + Math.sin(23.7 * s.t + 2 * phase)) : 0);
export const shown = (s) => ({ hw: s.hw + flicker(s, 0.4) + parallaxOf(s.eye, 1), ht: s.ht + flicker(s, 2.1) + parallaxOf(s.eye, 1) });

export function advance(s, dt) {
  const t = targets(s); const k = Math.min(1, dt / 0.6);
  return { hw: s.hw + (t.hw - s.hw) * k, ht: s.ht + (t.ht - s.ht) * k };
}

export function readRow(s, { g }) {
  if (s.collected === null) return { refuse: ['no-flow', 'Measure the flow rate first', 'Catch the outflow in the measuring cylinder for ten seconds.'] };
  if (airDrawn(s)) return { refuse: ['air', 'Air is being drawn into the throat', 'The pressure there has fallen below the atmosphere: close the valve a little.'] };
  if (!settledLevels(s)) return { refuse: ['moving', 'The surfaces are still moving', 'Wait until they stop before reading.'] };
  const sh = shown(s); const a = Math.round(sh.hw + g() * 0.3); const b = Math.round(sh.ht + g() * 0.3);
  const mm = s.manometer === 'water' ? a - b : b - a;
  const q = s.collected; const dP = (mm / 1000) * (s.manometer === 'water' ? CFG.rho : CFG.rhoHg - CFG.rho) * CFG.g;
  const v1 = velocity(q, CFG.wideCm2); const v2 = velocity(q, THROATS[s.throat].a);
  return {
    row: {
      n: s.rows.length + 1, throat: THROATS[s.throat].label, Q: +q.toFixed(1), Q2: Math.round(q * q), v1: +v1.toFixed(3), v2: +v2.toFixed(3), wide: a, narrow: b, mm, dP: +dP.toFixed(1),
      truth: { key: s.throat, manometer: s.manometer, bubble: s.bubble, turbulent: reynolds(s) > 4000, eye: s.eye },
    },
  };
}

export function analyse(rows) {
  const groups = Object.keys(THROATS).filter((k) => k !== 'tNone').map((k) => {
    const g = rows.filter((r) => r.truth.key === k && r.Q > 0.5);
    if (!g.length) return null;
    const x = g.map((r) => (r.Q * 1e-6) ** 2); const slope = g.reduce((p, r, i) => p + x[i] * r.dP, 0) / x.reduce((p, v) => p + v * v, 0);
    const A2 = THROATS[k].a * 1e-4; const A1 = CFG.wideCm2 * 1e-4;
    return { key: k, label: THROATS[k].label, n: g.length, flows: new Set(g.map((r) => r.Q)).size, rho: (2 * slope) / (1 / A2 ** 2 - 1 / A1 ** 2), slope };
  }).filter(Boolean);
  const flags = [];
  if (groups.some((g) => g.flows < 3)) flags.push('Take at least three flow rates with each throat to see that the difference grows as Q².');
  if (rows.some((r) => r.truth.bubble)) flags.push('A bubble was trapped in the throat standpipe: with the valve closed the two surfaces must stand level.');
  if (rows.some((r) => r.truth.manometer === 'mercury')) flags.push('Mercury is so dense that the difference is a millimetre or two: too small to read. Water is the right liquid here.');
  if (rows.some((r) => r.truth.turbulent)) flags.push('At these speeds the flow was turbulent: the surfaces flickered, and Bernoulli’s ideal streamline flow is only approximate.');
  if (rows.some((r) => r.truth.eye !== 'centre')) flags.push('The surfaces were read from above or below: parallax shifted them.');
  if (rows.some((r) => r.truth.key === 'tNone' && Math.abs(r.mm) > 3)) flags.push('With no constriction there is no speed-up: any difference left is the bubble or the reading.');
  const series = groups.map((g) => { const pts = rows.filter((r) => r.truth.key === g.key); const mx = Math.max(...pts.map((r) => r.Q2)); return { name: `throat ${g.label}`, points: pts.map((r) => [r.Q2, r.dP]), line: [[0, 0], [mx, g.slope * mx * 1e-12]] }; });
  return { n: rows.length, groups, flags, series };
}
