/** A careful student's run on a synthesis bench, shared by the four labs' tests. */
export const BEST = {
  acetanilide: { bath: 'room', min: 20, second: null, ml: 150 },
  dibenzal: { bath: 'room', min: 30, ml: 50 },
  nitro: { bath: 'ice', min: 45, ml: 80 },
  yellow: { bath: 'ice', min: 10, second: { bathAfter: 'warm', wait: 5, min: 20 }, ml: 80 },
};
export function prepare(station, id, { dry = 40 * 60, washMl = 20, ml, cooling = 'slow', min, bath, pace = 'drop', recryst = true, rate } = {}) {
  const get = () => station.useStore.getState(); const plan = BEST[id];
  get().newBatch(); get().setBath(bath ?? plan.bath); get().setPace(pace); get().setWash(washMl); get().setCooling(cooling); get().setSolventMl(ml ?? plan.ml);
  get().advance(8 * 60);                                            // cool (or rest) the flask in its bath before anything goes in
  get().add1();
  if (plan.second) { get().advance(plan.min * 60); get().add2(); get().advance(plan.second.wait * 60); get().setBath(bath ?? plan.second.bathAfter); get().advance((min ?? plan.second.min) * 60); } else get().advance((min ?? plan.min) * 60);
  get().pourIce(); get().filterIt(); get().advance(dry); get().weigh(); melt(station, { rate }); const crude = get().record();
  let pure = null;
  if (recryst) { get().purify(); get().advance(dry); get().weigh(); melt(station, { rate }); pure = get().record(); }
  return { crude, pure };
}
/** Heat fast to within 12 K of the melting point, then slowly, marking the first drop and the clear point. */
export function melt(station, { rate } = {}) {
  const get = () => station.useStore.getState();
  get().loadTube(); const { onset, end } = get().tube;
  get().setRate(rate ?? 'fast'); get().heat();
  let guard = 0;
  while (get().capT < onset - 14 && guard++ < 4000) get().advance(5);
  get().setRate(rate ?? 'slow');
  while (get().capT < onset + 0.15 && guard++ < 20000) get().advance(2);
  get().markLow();
  while (get().capT < end && guard++ < 30000) get().advance(2);
  get().markHigh(); get().heat();
}
