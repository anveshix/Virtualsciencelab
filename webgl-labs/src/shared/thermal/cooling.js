/** Heat loss from a vessel of liquid, the thermometers that watch it and the fit that tests Newton's law. Pure; SI and °C. */
export const psat = (t) => 0.61121 * Math.exp((18.678 - t / 234.5) * (t / (257.14 + t)));          // kPa, Buck

export const LIQUIDS = {
  water: { label: 'Water', c: 4186, rho: 1.0, evap: 1, colour: '#38bdf8' },
  oil: { label: 'Oil', c: 1670, rho: 0.91, evap: 0, colour: '#eab308' },
  glycerine: { label: 'Glycerine', c: 2430, rho: 1.26, evap: 0, colour: '#bae6fd' },
};

export const FINISH = {
  polished: { label: 'Polished', eps: 0.05, colour: '#c2825a', metal: 1, rough: 0.15 },
  blackened: { label: 'Blackened', eps: 0.95, colour: '#1c1917', metal: 0.2, rough: 0.95 },
  dullBlack: { label: 'Dull black', eps: 0.95, colour: '#1c1917', metal: 0.2, rough: 0.95 },
  dullGrey: { label: 'Dull grey', eps: 0.6, colour: '#6b7280', metal: 0.3, rough: 0.8 },
  glass: { label: 'Glass', eps: 0.9, side: 0.85, colour: '#bae6fd', metal: 0, rough: 0.05, clear: true },
};

/**
 * Watts lost per kelvin of excess. `v` is the vessel's own constants {side, rad, top, lid, evap, base, curve}; `scale` is how many reference fills it holds
 * (the wetted wall grows with the fill, the ends do not). Natural convection and evaporation make it grow a little with temperature: Newton's law is a good
 * approximation, not an identity.
 */
export function conductance(v, { finish, lid, evap = 1 }, scale, T, T0) {
  const f = FINISH[finish];
  const wall = v.side * scale * (f.side ?? 1) + v.rad * f.eps * scale;
  const top = lid ? v.lid : v.top + v.evap * evap * (psat(T) / psat(60));
  return Math.max(0, (wall + v.base + top) * (1 + (v.curve * (T - T0 - 30)) / 100));
}

/** The room drifts a little over a long run. */
export const roomAt = (room, t) => room + 0.25 * Math.sin((2 * Math.PI * t) / 1500);

/** What the bulb sees: the liquid itself when stirred; otherwise the warmer top layer, flickering as it turns over. */
export const bulbSees = (T, T0, stirred, t) => (stirred ? T : T + 0.06 * (T - T0) + 0.25 * Math.sin(t / 23));

/** Mercury lags its surroundings. */
export const lag = (reading, seen, dt, tau = 5) => reading + (seen - reading) * (1 - Math.exp(-dt / tau));

export const readTo = (value, leastCount) => Math.round(value / leastCount) * leastCount;

/** Least squares of ln(excess) against time: excess = A e^(−kt). Readings within half a degree of the room carry no information. */
export function fitDecay(points) {
  const p = points.filter(([, x]) => x > 0.5).map(([t, x]) => [t, Math.log(x)]);
  if (p.length < 3) return null;
  const n = p.length; const mt = p.reduce((a, q) => a + q[0], 0) / n; const my = p.reduce((a, q) => a + q[1], 0) / n;
  const sxx = p.reduce((a, q) => a + (q[0] - mt) ** 2, 0); const sxy = p.reduce((a, q) => a + (q[0] - mt) * (q[1] - my), 0);
  if (sxx === 0) return null;
  const slope = sxy / sxx; const lnA = my - slope * mt;
  const ssr = p.reduce((a, q) => a + (q[1] - lnA - slope * q[0]) ** 2, 0); const sst = p.reduce((a, q) => a + (q[1] - my) ** 2, 0);
  return { k: -slope, lnA, r2: sst ? 1 - ssr / sst : 1, n };
}
