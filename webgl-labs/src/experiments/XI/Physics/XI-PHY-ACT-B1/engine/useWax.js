import { createCooling } from '../../../../../shared/thermal/createCooling.js';
import { bulbSees, lag, roomAt } from '../../../../../shared/thermal/cooling.js';

export const MASS = 0.02; const GLASS_J = 15; export const LOSS = 0.12;                              // kg of wax, J/K of the tube, W/K
export const WAXES = {
  paraffin: { label: 'Paraffin wax', Tm: 58, width: 0.6, cs: 2100, cl: 2200, latent: 200e3, undercool: 0.3 },
  beeswax: { label: 'Beeswax', Tm: 63, width: 4, cs: 2300, cl: 2300, latent: 177e3, undercool: 0.5 },
  stearic: { label: 'Stearic acid', Tm: 69, width: 0.3, cs: 2000, cl: 2300, latent: 199e3, undercool: 1.8 },
};
export const THERMOMETERS = { t1: 1, t05: 0.5, t01: 0.1 };

const caps = (w) => ({ Cs: MASS * w.cs + GLASS_J, Cl: MASS * w.cl + GLASS_J, L: MASS * w.latent });
/** Enthalpy (J, zero where solid wax begins to melt) at a starting temperature. */
export function enthalpyAt(w, T) {
  const { Cs, Cl, L } = caps(w); const lo = w.Tm - w.width / 2; const hi = w.Tm + w.width / 2;
  if (T >= hi) return L + Cl * (T - hi);
  if (T <= lo) return Cs * (T - lo);
  return (L * (T - lo)) / w.width;
}
/** Temperature, solid fraction and whether crystals have begun, from the enthalpy. A liquid cools a little below its melting point before it crystallises. */
export function stateOf(w, E, nucleated) {
  const { Cs, Cl, L } = caps(w); const lo = w.Tm - w.width / 2; const hi = w.Tm + w.width / 2;
  if (E >= L) return { T: hi + (E - L) / Cl, solid: 0, nucleated: false };
  if (E <= 0) return { T: lo + E / Cs, solid: 1, nucleated: true };
  if (!nucleated) { const T = hi + (E - L) / Cl; if (T > lo - w.undercool) return { T, solid: 0, nucleated: false }; }
  return { T: lo + (w.width * E) / L, solid: 1 - E / L, nucleated: true };
}
export const looks = (solid) => (solid >= 0.995 ? 'solid' : solid > 0.01 ? 'clouding' : 'clear liquid');

export function analyse(rows) {
  const run = rows.at(-1)?.run; const mine = rows.filter((r) => r.run === run);
  const flat = [];
  let best = [];
  for (let i = 1; i < mine.length; i += 1) {
    const a = mine[i - 1]; const b = mine[i]; const rate = Math.abs(b.temp - a.temp) / Math.max(1, b.time - a.time);
    if (rate < 0.012 && b.temp > b.room + 5) { flat.push(b); if (flat.length === 1) flat.unshift(a); } else if (flat.length) { if (flat.length > best.length) best = [...flat]; flat.length = 0; }
  }
  if (flat.length > best.length) best = [...flat];
  const plateau = best.length >= 3 ? best.reduce((s, r) => s + r.temp, 0) / best.length : NaN;
  const flags = [];
  const roomNow = mine.at(-1)?.room; const Tm = mine.length ? WAXES[mine[0].waxKey].Tm : 0;
  if (mine.length && roomNow >= Tm - 1) flags.push('The room is as warm as the wax melts: it cannot set, and there is no plateau to find.');
  else if (mine.length >= 4 && !Number.isFinite(plateau)) flags.push(mine.length > 1 && mine[1].time - mine[0].time >= 300 ? 'Readings every five minutes step over the plateau: read more often.' : 'No plateau in these readings yet: keep timing until the wax has set.');
  if (mine.some((r) => r.unstirred)) flags.push('Unstirred wax sets from the outside, so the thermometer in the middle does not read one temperature.');
  const curve = mine.length ? [{ name: 'temperature', points: mine.map((r) => [r.min, r.temp]) }] : [];
  return { n: rows.length, plateau, points: best.length, flags, series: curve };
}

const WAXSTATE = { initial: 'liquid', states: { liquid: { on: { FREEZE: 'solidifying', SET: 'solid', MELT: 'liquid' } }, solidifying: { on: { SET: 'solid', MELT: 'liquid' } }, solid: { on: { MELT: 'liquid' } } } };

const station = createCooling({
  code: 'XI-PHY-ACT-B1', seed: 0x9ac1,
  apparatus: { wax: 'paraffin', startTemp: 85, room: 28, thermo: 't05', stirred: true, E: 0, nucleated: false, solid: 0, T: 28, interval: 30 },
  analyse,
  leastCount: (s) => THERMOMETERS[s.thermo],
  machines: { freezing: WAXSTATE },
  start: (s) => { const w = WAXES[s.wax]; const E = enthalpyAt(w, s.startTemp); const st = stateOf(w, E, s.startTemp < w.Tm); return { E, nucleated: st.nucleated, solid: st.solid, T: st.T, reading: st.T, auto: s.interval }; },
  physics: (s, dt, { fsm }) => {
    const w = WAXES[s.wax]; const T0 = roomAt(s.room, s.clock); const E = s.E - LOSS * (s.T - T0) * dt; const st = stateOf(w, E, s.nucleated);
    const seen = s.stirred ? st.T : st.T + (st.solid > 0.01 && st.solid < 0.995 ? 6 * (1 - st.solid) : 0.08 * (st.T - T0));
    if (st.solid <= 0.01) { if (!fsm.freezing.matches('liquid')) fsm.freezing.send('MELT'); } else if (st.solid >= 0.995) { if (!fsm.freezing.matches('solid')) fsm.freezing.send('SET'); } else if (fsm.freezing.matches('liquid')) fsm.freezing.send('FREEZE');
    return { E, nucleated: st.nucleated, solid: st.solid, T: st.T, reading: lag(s.reading, bulbSees(seen, T0, true, s.clock), dt, 6) };
  },
  row: (s) => ({ state: looks(s.solid), wax: WAXES[s.wax].label, waxKey: s.wax, unstirred: !s.stirred }),
  extend: ({ get, fsm }) => {
    const apply = (patch) => { fsm.freezing.send('MELT'); get().apply({ solid: 0, ...patch }); };
    return {
      setWax: (wax) => apply({ wax }),
      setStart: (startTemp) => apply({ startTemp }),
      setRoom: (room) => apply({ room }),
      setThermometer: (thermo) => apply({ thermo }),
      setStirred: (stirred) => apply({ stirred }),
      setInterval: (interval) => apply({ interval, auto: interval }),
    };
  },
});
export const useWax = station.useStore;
