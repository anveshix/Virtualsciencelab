/**
 * robotKit — a student's hands for the sonometer labs' verifiers and probes: where the wire resonates (from the bench's own constants), and bringing the movable bridge up to the place from
 * one side, half a millimetre at a time with the fork ringing, until the rider is thrown. Built on the store of whichever lab it is given.
 *
 *   const { get, resonantSpan, sweep } = sonoRobot(useStore);
 */
import * as S from './physics.js';

export function sonoRobot(store) {
  const get = () => store.getState();
  /** The span (cm) at which the wire now resonates in mode n with the fork (or, for a mains bench, `hz`). */
  const resonantSpan = (id = get().forkId, n = 1, hz = null) => {
    const s = get(); const ph = s.truth(); const fd = hz ?? S.FORKS[id] * (1 + s.hidden.forkErr[id]);
    return (S.resonantL(ph.P, n, fd, ph.T, ph.mu) - s.hidden.edgeL - s.hidden.edgeR) * 100;
  };
  /** Start `from` cm short of (dir = +1) or beyond (−1) the place, strike the fork and walk the bridge towards it until the rider goes; the span (cm) where it went, or NaN. */
  const sweep = (dir, { from = 0.6, stepMm = 0.5, dwell = 0.3, n = 1, riderAt = 0.5, l0 = null, strike = true } = {}) => {
    const place = l0 ?? resonantSpan(get().forkId, n);
    get().setSpan(place - dir * from); if (strike) get().strikeFork(); get().advance(2); get().centreRider(); get().setRider(riderAt);   // a moment for the wire to settle before a rider goes on
    for (let i = 0; i < 90; i += 1) {
      get().advance(dwell); if (get().riderState === 'thrown') return get().span * 100;
      get().nudgeSpan(dir * stepMm);
    }
    return NaN;
  };
  return { get, resonantSpan, sweep };
}
