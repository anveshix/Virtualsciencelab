import { createCooling } from '../../../../../shared/thermal/createCooling.js';
import { LIQUIDS, bulbSees, conductance, fitDecay, lag, roomAt } from '../../../../../shared/thermal/cooling.js';

export const VESSEL = { side: 0.18, rad: 0.095, top: 0.22, lid: 0.05, evap: 0.03, base: 0.04, curve: 0.15 };
export const CAL_J = 40;
export const SURFACES = { dullBlack: 'Dull black', dullGrey: 'Dull grey', polished: 'Polished' };

export const heatCapacity = (s) => ((s.volume * LIQUIDS[s.liquid].rho) / 1000) * LIQUIDS[s.liquid].c + CAL_J;
const loss = (s, T, T0) => conductance(VESSEL, { finish: s.surface, lid: s.lid, evap: LIQUIDS[s.liquid].evap }, s.volume / 100, T, T0);
export const lossNow = (s) => loss(s, s.room + s.startExcess, s.room);

const FACTORS = ['liquid', 'surface', 'cover', 'volume'];
const label = (g) => `${g.liquid}, ${g.surface}, ${g.cover}, ${g.volume} cm³`;

export function analyse(rows) {
  const runs = new Map();
  for (const r of rows) { const list = runs.get(r.run) ?? []; list.push(r); runs.set(r.run, list); }
  const groups = new Map();
  for (const list of runs.values()) {
    const fit = fitDecay(list.map((r) => [r.time, r.excess])); if (!fit) continue;
    const head = Object.fromEntries(FACTORS.map((f) => [f, list[0][f]])); const key = label(head);
    const g = groups.get(key) ?? { ...head, key, ks: [] }; g.ks.push(fit.k); groups.set(key, g);
  }
  const table = [...groups.values()].map((g) => ({ ...g, k: g.ks.reduce((a, b) => a + b, 0) / g.ks.length })).sort((a, b) => b.k - a.k);
  const differ = (a, b) => FACTORS.filter((f) => a[f] !== b[f]);
  const fair = table.flatMap((a, i) => table.slice(i + 1).map((b) => ({ f: differ(a, b), a, b }))).filter((p) => p.f.length === 1);
  const last = rows.at(-1)?.run; const mine = rows.filter((r) => r.run === last); const fit = fitDecay(mine.map((r) => [r.time, r.excess]));
  const flags = [];
  if (table.length === 1) flags.push('Now run it again with one thing changed, and compare.');
  if (table.length >= 2 && !fair.length) flags.push('Every pair of runs differs in more than one thing: change one factor at a time or nothing can be concluded.');
  if (rows.some((r) => r.unstirred)) flags.push('A run was not stirred: the thermometer read the warmer top layer.');
  if (mine.length > 1 && mine.length < 6) flags.push('Time each run for longer: six readings or more.');
  const series = fit ? [{ name: 'ln(excess), last run', points: mine.filter((r) => r.excess > 0.5).map((r) => [r.time, Math.log(r.excess)]), line: [[0, fit.lnA], [mine.at(-1).time, fit.lnA - fit.k * mine.at(-1).time]] }] : [];
  return { n: rows.length, table, fair: fair.map((p) => ({ factor: p.f[0], a: p.a.key, b: p.b.key, faster: p.a.k > p.b.k ? p.a : p.b, ratio: Math.max(p.a.k, p.b.k) / Math.min(p.a.k, p.b.k) })), flags, series };
}

export const station = createCooling({
  code: 'XI-PHY-ACT-B5', seed: 0x9ac5,
  apparatus: { liquid: 'water', surface: 'dullBlack', lid: false, volume: 200, startExcess: 45, room: 28, stirred: true, T: 28 },
  analyse,
  start: (s) => ({ T: s.room + s.startExcess, reading: s.room + s.startExcess }),
  physics: (s, dt) => { const T0 = roomAt(s.room, s.clock); const T = s.T - ((loss(s, s.T, T0) * (s.T - T0)) / heatCapacity(s)) * dt; return { T, reading: lag(s.reading, bulbSees(T, T0, s.stirred, s.clock), dt) }; },
  row: (s, reading, room) => ({ liquid: LIQUIDS[s.liquid].label, surface: SURFACES[s.surface], cover: s.lid ? 'lidded' : 'open', volume: s.volume, ln: reading - room > 0.5 ? +Math.log(reading - room).toFixed(3) : '—', unstirred: !s.stirred }),
  extend: ({ get }) => ({
    setLiquid: (liquid) => get().apply({ liquid }),
    setSurface: (surface) => get().apply({ surface }),
    setLid: (lid) => get().apply({ lid }),
    setVolume: (volume) => get().apply({ volume }),
    setExcess: (startExcess) => get().apply({ startExcess }),
    setRoom: (room) => get().apply({ room }),
    setStirred: (stirred) => get().apply({ stirred }),
  }),
});
export const useFactors = station.useStore;
