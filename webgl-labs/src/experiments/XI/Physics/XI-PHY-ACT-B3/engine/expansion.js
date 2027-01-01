/** A flask with a stem in a water bath. Pure. Volumes cm³, levels mm up the stem, temperatures °C. */
import { waterRho } from '../../../../../shared/capillary/physics.js';

export const ROOM = 20; export const STEM_MM = 300; export const H0 = 50;
export const LIQUIDS = {
  water: { label: 'Water', colour: '#38bdf8' }, alcohol: { label: 'Ethanol', gamma: 1.1e-3, colour: '#fbbf24' },
  glycerine: { label: 'Glycerine', gamma: 5.0e-4, colour: '#a5f3fc' }, mercury: { label: 'Mercury', gamma: 1.82e-4, colour: '#d5dbe5' },
};
export const VESSELS = { glass: { label: 'Soda glass', alpha: 9e-6 }, pyrex: { label: 'Pyrex', alpha: 3.3e-6 }, steel: { label: 'Steel', alpha: 12e-6 } };
export const STEMS = { narrow: { label: '2 mm bore', d: 2 }, medium: { label: '3 mm bore', d: 3 }, wide: { label: '5 mm bore', d: 5 } };
export const boreArea = (s) => Math.PI * (STEMS[s.stem].d / 2) ** 2;                                   // mm²
export const volumeRatio = (liquid, T, T0 = ROOM) => (liquid === 'water' ? waterRho(T0) / waterRho(T) : 1 + LIQUIDS[liquid].gamma * (T - T0));

/** Where the liquid stands: its own expansion less the flask's. */
export function levelMm(s) {
  const dV = s.volume * (volumeRatio(s.liquid, s.tl) - 1) - s.volume * 3 * VESSELS[s.vessel].alpha * (s.tg - ROOM);   // cm³
  return H0 + (dV * 1000) / boreArea(s);
}

export const freshBench = () => ({ liquid: 'water', vessel: 'glass', stem: 'wide', volume: 150, rise: 40, correct: true, tb: ROOM, tg: ROOM, tl: ROOM, th: ROOM, zero: null, spilled: false });

export function advance(s, dt) {
  const target = s.bath === 'heating' ? ROOM + s.rise : ROOM; const inBath = s.flask === 'in';
  const k = (tau) => 1 - Math.exp(-dt / tau);
  const tb = s.tb + (target - s.tb) * k(60); const th = s.th + (tb - s.th) * k(4);
  const tg = inBath ? s.tg + (tb - s.tg) * k(2.5) : s.tg + (ROOM - s.tg) * k(120);                  // the glass takes the bath's temperature long before what is inside it
  const tl = s.tl + (tg - s.tl) * k(60 * (s.volume / 150) ** (1 / 3));
  const spilled = s.spilled || levelMm({ ...s, tl, tg }) >= STEM_MM;
  return { tb, tg, tl, th, spilled };
}

export function analyse(rows, state) {
  if (!rows.length) return { n: 0, apparent: NaN, real: NaN, flags: [], series: [] };
  const last = rows.at(-1); const mine = rows.filter((r) => r.key === last.key);
  const apparent = mine.reduce((a, r) => a + r.dT * r.frac, 0) / mine.reduce((a, r) => a + r.dT * r.dT, 0);
  const real = apparent + (state.correct ? 3 * VESSELS[last.vesselKey].alpha : 0);
  const flags = [];
  if (mine.length < rows.length) flags.push('Rows with another liquid, flask or stem are left out.');
  if (rows.some((r) => r.truth.warmZero)) flags.push('The starting level was noted after the flask had begun to warm.');
  if (rows.some((r) => r.truth.unsteady)) flags.push('A level was read before the liquid had caught up with the bath: wait until it stops moving.');
  if (rows.some((r) => r.truth.spilled)) flags.push('The liquid reached the top of the stem and overflowed: use a wider stem or a smaller rise.');
  if (!state.correct) flags.push("The flask expands too: add its cubical expansivity (three times the linear one) for the liquid's real value.");
  if (mine.some((r) => r.rise < 12)) flags.push('A rise of only a few millimetres is hard to read: use a finer stem or heat further.');
  if (last.liquidKey === 'water' && mine.length > 1) flags.push('Water expands faster the warmer it is, so the average over your range is not a constant of water.');
  const xmax = Math.max(...mine.map((r) => r.dT));
  return { n: rows.length, apparent, real, flags, series: [{ name: 'fractional expansion', points: mine.map((r) => [r.dT, r.frac * 1000]), line: [[0, 0], [xmax, apparent * xmax * 1000]] }] };
}
