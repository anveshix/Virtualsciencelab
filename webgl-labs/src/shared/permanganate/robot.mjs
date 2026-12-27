/**
 * robot.mjs — a student for the permanganate benches, in plain Node: the same actions the interface offers, through the store,
 * and only what a student could see (the colour, the clock, the burette read at its rim). Used by the labs' verifiers.
 */
import * as P from './permanganate.js';

export function makeRobot(useStore, engine) {
  const get = () => useStore.getState();
  let plate = null;                                   // a student keeping the flask warm: [lo, hi] °C, or null

  const keepWarm = () => {
    if (!plate) return;
    const T = get().tempC;
    if (T < plate[0] && get().heater !== 'on') get().setHeater('on');
    if (T > plate[1] && get().heater === 'on') get().setHeater('off');
  };
  /** Let `sec` seconds of bench time go by (the clock is ×4, so a tick is 0.2 s). */
  const settle = (sec) => { for (let i = 0; i < Math.round(sec / 0.2); i += 1) { get().tick(0.05); if (i % 5 === 0) keepWarm(); } };
  const seen = () => get().world.dE >= P.VISIBLE_DE;
  /** Wait for the tinge to go, at most `max` s; the seconds it took. */
  const fade = (max = 150) => { let t = 0; while (seen() && t < max) { settle(1); t += 1; } return t; };
  /** What the student reads at the upper rim, to half a division. */
  const read = (eye) => P.roundRead(P.rimReading(engine.reading(get()), eye ?? get().eye));
  const warm = (lo = 62, hi = 68) => { plate = [lo, hi]; get().setHeater('on'); while (get().tempC < hi - 3) settle(1); };
  const stopWarming = () => { plate = null; get().setHeater('off'); };

  /** A fresh flask, the burette refilled if it is low, the standard and the acid set, the plate going, the tip cleared, the initial reading noted. */
  function prepare({ heat = true, band = [62, 68], clear = true, acid, acidMl, note = true, eye } = {}) {
    get().setHeater('off'); plate = null;
    get().freshFlask(); if (engine.remaining(get()) < 24) get().refill();
    if (acid) get().setAcid(acid);
    if (acidMl !== undefined) get().setAcidMl(acidMl);
    if (heat) warm(band[0], band[1]);
    if (clear) get().clearTip();
    if (eye) get().setEye(eye);
    if (note) { get().setEntry(read()); get().noteInitial(); }
  }

  /**
   * Run permanganate in as a student does: lumps (waiting for each to fade) to `lumpTo` mL, then single drops, calling the end point at
   * the first tinge that is still there `hold` seconds after a drop. `patience` > 0 is a student who calls it after that many seconds
   * of a tinge instead of waiting for the fade. Returns what was seen.
   */
  function run({ lump = 1, lumpTo, patience = 0, hold = P.HOLD_S, maxDrops = 120 } = {}) {
    const stop = lumpTo ?? engine.veqIdeal(get()) - 1;
    const log = { first: null, fades: [], drops: 0, called: false };
    get().addDrop(); get().swirl(); settle(2); log.first = fade(900);
    while (get().liquid < stop) {
      get().addMl(lump); get().swirl(); settle(2);
      if (patience > 0) { settle(patience); if (seen()) { log.called = true; return log; } } else log.fades.push(fade(900));
    }
    for (; log.drops < maxDrops; log.drops += 1) {
      get().addDrop(); get().swirl(); settle(3);
      if (seen()) { settle(hold + 1); if (seen()) { log.called = true; break; } }
    }
    return log;
  }

  /** Read the burette and note it, as the final reading. */
  function finish({ eye, offset = 0 } = {}) { get().setEntry(Math.max(0, read(eye) + offset)); get().noteFinal(); return get().log[get().log.length - 1]; }

  return { get, settle, seen, fade, read, warm, stopWarming, prepare, run, finish, keepWarm };
}
