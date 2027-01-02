/**
 * A drop of the unknown on a strip of filter paper (the grease-spot test), as state: how much water is still in the paper, how much fat is in it, and what that looks like against the light.
 *
 * Water makes paper translucent while it is there, and the paper goes opaque again as it dries; fat does not evaporate, so a fatty spot stays translucent. A drop is 0.05 mL. The water goes
 * at a rate proportional to the saturation vapour pressure of the air over the paper — about eight minutes for a drop at room temperature, over a minute above a 60 °C bath, seconds at 96 °C.
 */
export const SPOT_ML = 0.05;

/** The saturation vapour pressure of water in kPa (Magnus). */
const pv = (T) => 0.61078 * Math.exp((17.27 * T) / (T + 237.3));

export function makeSpot(compound, bottle, at) {
  const p = compound.perMl ?? { water: 1000, fat: 0, dry: 0 };
  return { bottle, at, waterMg: p.water * SPOT_ML, fatMg: p.fat * SPOT_ML, dryMg: p.dry * SPOT_ML };
}

/** `dt` seconds with the air over the paper at `airC` °C. The same object when there is nothing left to dry. */
export function dryStep(spot, dt, airC) {
  if (spot.waterMg <= 0) return spot;
  return { ...spot, waterMg: Math.max(0, spot.waterMg - 0.1 * (pv(airC) / pv(25)) * dt) };
}

/** The air over the paper: on the bench it is the room; held above the water bath it is most of the way to the bath. */
export const airOver = (place, plateC) => (place === 'hot' ? 25 + 0.7 * (plateC - 25) : 25);

export const WET_MG = 2;           // below this the paper looks dry
/** What the spot looks like: how translucent (0…1), whether it is wet, and in words. */
export function spotLooks(spot) {
  const wet = spot.waterMg > WET_MG;
  const grease = 1 - Math.exp(-spot.fatMg / 0.8);
  const water = wet ? Math.min(1, spot.waterMg / 12) * 0.8 : 0;
  const clear = Math.max(grease, water);
  let text;
  if (wet) text = grease > 0.3 ? 'a translucent spot that is still wet, and an oily ring spreading round it' : 'a translucent, damp spot (water makes paper translucent too)';
  else if (grease > 0.6) text = 'a dry paper with a translucent, greasy spot that has not gone';
  else if (grease > 0.15) text = 'a dry paper with a faint translucent mark where the drop was';
  else text = spot.dryMg > 1.5 ? 'a dry paper with a faint stiff patch where the drop was, and no translucent spot' : 'a dry paper with no mark where the drop was';
  return { wet, grease, clear, text };
}
