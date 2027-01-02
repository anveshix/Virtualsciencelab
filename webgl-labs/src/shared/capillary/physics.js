/** Capillarity. Pure. SI inside; tube radii and heights exposed in cm. */
export const G = 9.81;
export const waterT = (t) => 0.07564 - 0.0001391 * t - 3e-7 * t * t;                                   // N/m
export const waterRho = (t) => 999.97495 * (1 - ((t - 3.983035) ** 2 * (t + 301.797)) / (522528.9 * (t + 69.34881)));   // kg/m³, Tanaka et al. 2001

/** Surface tension of detergent solution (Szyszkowski up to the critical micelle concentration, then flat). */
export const CMC = 0.15; const A = 0.01; const T_SAT = 0.031;
export const detergentT = (c, t) => { const T0 = waterT(t); const B = (T0 - T_SAT) / Math.log(1 + CMC / A); return T0 - B * Math.log(1 + Math.min(Math.max(c, 0), CMC) / A); };

export const LIQUIDS = {
  water: { label: 'Water', T: (s) => waterT(s.temp), rho: (s) => waterRho(s.temp), angle: 0, colour: '#38bdf8' },
  soapy: { label: 'Soap solution', T: () => 0.0305, rho: () => 999, angle: 0, colour: '#a5b4fc' },
  mercury: { label: 'Mercury', T: (s) => 0.465 - 0.0002 * (s.temp - 20), rho: () => 13546, angle: 140, colour: '#d5dbe5' },
  detergent: { label: 'Detergent solution', T: (s) => detergentT(s.conc, s.temp), rho: () => 998, angle: 0, colour: '#7dd3fc' },
};

/** Contact angle actually made in this tube (degrees): grease and a dry, unwetted bore raise it for water. */
export const contactAngle = (liquid, tube, wetted) => {
  if (liquid === 'mercury') return 140;
  if (tube === 'greasy') return 52;
  return wetted ? 0 : 16;
};

/** Height of the meniscus (its lowest point, or for mercury its crown) above the free surface, cm; negative is a depression. */
export function riseCm(liquid, s, rCm) {
  const L = LIQUIDS[liquid]; const r = rCm / 100; const c = Math.cos((contactAngle(liquid, s.tubeState, s.wetted) * Math.PI) / 180);
  const h = (2 * L.T(s) * c) / (r * L.rho(s) * G);
  return (h - Math.sign(c) * (r / 3)) * 100;
}
/** The student's surface tension from what they measured, with the data-book contact angle (N/m). */
export function tensionFrom(liquid, temp, rCm, hCm) {
  const r = rCm / 100; const h = hCm / 100; const c = Math.cos((LIQUIDS[liquid].angle * Math.PI) / 180);
  const rho = LIQUIDS[liquid].rho({ temp, conc: 0 });
  return (r * rho * G * (h + Math.sign(c) * (r / 3))) / (2 * c);
}
