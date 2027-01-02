/**
 * thermal.js — the heat of a preparation bench: a water bath on a plate, a dish standing on it, the dish evaporating, and a dish
 * left to cool in the air or in ice. Pure: no React, no three, no store, no clock.
 *
 * WATER BATH. C_b dT_b/dt = P − U_b (T_b − T_room) while below 100 °C; at 100 °C the surplus boils water away (the bath is taken to be topped up).
 *
 * DISH ON THE BATH. The liquor gains heat through the glaze from the steam under it, loses a little to the air, and loses a lot by
 * evaporation, which is what sets its temperature:
 *
 *   C_d dT/dt = UA (T_b − T) − L·ṁ − hA (T − T_room)           ṁ = K · (A/A₀) · (a_w p_sat(T) − p_room)
 *
 * p_sat is Antoine's equation for water (1–100 °C), a_w the activity of the water in the liquor (Raoult with an osmotic coefficient φ),
 * and K is set so that an 8 cm basin of pure water on a boiling bath loses about a gram a minute, which puts it at about 82 °C — what a thermometer in
 * the basin reads. As the liquor concentrates a_w falls, so it evaporates more slowly and its temperature rises: no rule says so.
 *
 * COOLING AWAY FROM THE BATH. Newton's law, integrated exactly over the step (so the nucleation that follows does not inherit the frame rate),
 * with the time constants of XI-CHE-B03's cooling regimes.
 */
export const ROOM_C = 25;
export const L_VAP = 2.27e6;                        // J/kg, water near 90 °C
export const CP_WATER = 4.18;                       // J/(g K)
export const BATH = { C: 1772, P: 600, U: 2.5, T_BOIL: 100 };
export const DISH = { massG: 55, cp: 0.9, UA: 3.0, hA: 0.35, areaCm2: 50, K: 3.1e-4, A0: 50 };
export const PHI_OSMOTIC = 0.8;
export const THERMOMETER_TAU = 6;                   // s, a mercury bulb in liquor that is being stirred now and then

/** Saturated vapour pressure of water, kPa (Antoine, 1–100 °C: A 8.07131, B 1730.63, C 233.426, mmHg). */
export const pSat = (tC) => 10 ** (8.07131 - 1730.63 / (233.426 + Math.min(Math.max(tC, 1), 100))) * 0.133322;

/** The time constants of the three ways a dish may be left to cool (s) and what they cool towards; XI-CHE-B03's regimes. */
export const COOLING_TAU = { slow: 14400, bench: 2400, ice: 300 };
export const COOLING_TARGET = (mode, roomC = ROOM_C) => (mode === 'ice' ? 1 : roomC);

/** Newton's law, exact over the step. */
export const relax = (tC, target, tau, dt) => target + (tC - target) * Math.exp(-dt / tau);

/** The bath: `on` is the plate. Returns the new temperature. Sub-steps of 1 s keep the boiling cap clean. */
export function stepBath(tC, on, dt, roomC = ROOM_C) {
  let t = tC; let left = dt;
  while (left > 1e-9) {
    const h = Math.min(1, left); left -= h;
    const q = (on ? BATH.P : 0) - BATH.U * (t - roomC);
    t = Math.min(BATH.T_BOIL, t + (q * h) / BATH.C);
  }
  return Math.max(roomC - 5, t);
}

/** Water activity of a liquor: n_w / (n_w + φ·n_particles). */
export const waterActivity = (waterKg, particlesMol) => {
  const nw = waterKg / 0.018015;
  return nw / (nw + PHI_OSMOTIC * Math.max(0, particlesMol));
};

/**
 * Advance a dish standing ON the bath. `liq`: { tC, waterKg, particlesMol, liquorG (everything that is hot: water + dissolved + crystal), crystalG, areaCm2? }.
 * Returns { tC, evapKg }.
 */
export function stepDishOnBath(liq, bathC, dt, roomC = ROOM_C) {
  const area = liq.areaCm2 ?? DISH.areaCm2;
  const C = DISH.massG * DISH.cp + Math.max(liq.liquorG - liq.crystalG, 0) * 3.6 + liq.crystalG * 1.1;
  let t = liq.tC; let evap = 0; let water = liq.waterKg; let left = dt;
  while (left > 1e-9) {
    const h = Math.min(0.5, left); left -= h;
    const aw = waterActivity(water, liq.particlesMol);
    const mdot = water > 0 ? Math.max(0, DISH.K * (area / DISH.A0) * (aw * pSat(t) - 0.5 * pSat(roomC))) / 1000 : 0;   // kg/s
    const q = DISH.UA * (bathC - t) - L_VAP * mdot - DISH.hA * (t - roomC);
    t += (q * h) / C;
    const gone = Math.min(water, mdot * h);
    water -= gone; evap += gone;
  }
  return { tC: t, evapKg: evap };
}

/** A thermometer's bulb relaxing to the liquor. */
export const readThermometer = (bulbC, liquorC, dt) => relax(bulbC, liquorC, THERMOMETER_TAU, dt);
