import { createCooling } from '../../../../../shared/thermal/createCooling.js';
import { bulbSees, conductance, fitDecay, lag, roomAt } from '../../../../../shared/thermal/cooling.js';

export const VESSEL = { side: 0.38, rad: 0.17, top: 0.3, lid: 0.08, evap: 0.045, base: 0, curve: 0.2 };
export const CAL_J = 38.5;                                                                          // water equivalent of the calorimeter, J/K
export const VESSELS = { polished: 'Polished copper', blackened: 'Blackened copper', glass: 'Glass beaker' };

export const heatCapacity = (s) => (s.massG / 1000) * 4186 + CAL_J;
export const lossNow = (s, T = s.T) => conductance(VESSEL, { finish: s.vessel, lid: s.lid }, s.massG / 100, T, s.room);

export function analyse(rows) {
  const run = rows.at(-1)?.run; const mine = rows.filter((r) => r.run === run);
  const fit = fitDecay(mine.map((r) => [r.time, r.excess]));
  const flags = [];
  if (mine.length && mine.length < 6) flags.push('Take at least six readings over several minutes.');
  if (mine.length > 2 && mine.at(-1).time - mine[0].time < 300) flags.push('Let it cool for longer: the curve needs a range to show its shape.');
  if (mine.some((r) => r.unstirred)) flags.push('Without stirring the top stays hotter and the thermometer reads it: stir.');
  if (new Set(mine.map((r) => r.room)).size > 2) flags.push('The room temperature changed during the run.');
  let bend = null;
  if (mine.length >= 8) {
    const half = Math.floor(mine.length / 2); const a = fitDecay(mine.slice(0, half + 1).map((r) => [r.time, r.excess])); const b = fitDecay(mine.slice(half).map((r) => [r.time, r.excess]));
    if (a && b) bend = a.k / b.k;
  }
  const xmax = mine.length ? mine.at(-1).time : 0;
  const series = fit ? [{ name: 'ln(θ − θ₀)', points: mine.filter((r) => r.excess > 0.5).map((r) => [r.time, Math.log(r.excess)]), line: [[0, fit.lnA], [xmax, fit.lnA - fit.k * xmax]] }] : [];
  const curve = mine.length ? [{ name: 'temperature', points: mine.map((r) => [r.time, r.temp]) }] : [];
  return { n: rows.length, k: fit?.k ?? NaN, r2: fit?.r2 ?? NaN, half: fit ? Math.LN2 / fit.k : NaN, bend, flags, series, curve };
}

export const station = createCooling({
  code: 'XI-PHY-B06', seed: 0x9ab6,
  apparatus: { vessel: 'polished', massG: 100, startTemp: 80, room: 25, lid: false, stirred: true, T: 25 },
  analyse,
  start: (s) => ({ T: s.startTemp, reading: s.startTemp }),
  physics: (s, dt) => {
    const T0 = roomAt(s.room, s.clock); const T = s.T - ((conductance(VESSEL, { finish: s.vessel, lid: s.lid }, s.massG / 100, s.T, T0) * (s.T - T0)) / heatCapacity(s)) * dt;
    return { T, reading: lag(s.reading, bulbSees(T, T0, s.stirred, s.clock), dt) };
  },
  row: (s, reading, room) => ({ vessel: VESSELS[s.vessel], lidOn: s.lid ? 'yes' : 'no', ln: reading - room > 0.5 ? +Math.log(reading - room).toFixed(3) : '—', unstirred: !s.stirred }),
  extend: ({ get }) => ({
    setVessel: (vessel) => get().apply({ vessel }),
    setMass: (massG) => get().apply({ massG }),
    setStart: (startTemp) => get().apply({ startTemp }),
    setRoom: (room) => get().apply({ room }),
    setLid: (lid) => get().apply({ lid }),
    setStirred: (stirred) => get().apply({ stirred }),
  }),
});
export const useCoolingCurve = station.useStore;
