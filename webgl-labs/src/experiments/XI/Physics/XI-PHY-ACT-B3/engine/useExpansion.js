import { createStation, parallaxOf } from '../../../../../shared/station/createStation.js';
import { LIQUIDS, ROOM, STEMS, STEM_MM, VESSELS, advance, analyse, boreArea, freshBench, levelMm } from './expansion.js';

const BATH = { initial: 'cold', states: { cold: { on: { HEAT: 'heating' } }, heating: { on: { COOL: 'cold' } } } };
const FLASK = { initial: 'out', states: { out: { on: { LOWER: 'in' } }, in: { on: { LIFT: 'out' } } } };

export const station = createStation({
  code: 'XI-PHY-ACT-B3', seed: 0x9ac3, fresh: freshBench, analyse, sub: 0.5, machines: { bath: BATH, flask: FLASK },
  read: (s, { g }) => {
    if (s.zero === null) return { refuse: ['nozero', 'Note the cold level first', 'The rise is measured from where the liquid stood before heating.'] };
    const level = Math.round(Math.min(STEM_MM, levelMm(s)) + parallaxOf(s.eye, 1) + g() * 0.25);
    const dT = Math.round((s.th - ROOM) * 2) / 2; const rise = level - s.zero.mm;
    if (s.flask !== 'in' || dT < 3) return { refuse: ['cold', 'Lower the flask into a hot bath first', ''] };
    const frac = (rise * boreArea(s)) / 1000 / s.volume;
    return {
      row: {
        n: s.rows.length + 1, key: `${s.liquid}@${s.vessel}@${s.stem}@${s.volume}`, liquidKey: s.liquid, vesselKey: s.vessel, liquid: LIQUIDS[s.liquid].label, dT, volume: s.volume, rise, dV: +((rise * boreArea(s)) / 1000).toFixed(3), frac,
        truth: { warmZero: s.zero.warm, unsteady: Math.abs(s.tl - s.tb) > 0.7 || Math.abs((s.bath === 'heating' ? ROOM + s.rise : ROOM) - s.tb) > 1, spilled: s.spilled },
      },
    };
  },
  step: (s, dt) => advance(s, dt),
  extend: ({ get, set, act, say, fsm, g }) => {
    const fill = (patch) => { if (fsm.bath.matches('heating')) fsm.bath.send('COOL'); if (fsm.flask.matches('in')) fsm.flask.send('LIFT'); act({ ...patch, tb: ROOM, tg: ROOM, tl: ROOM, th: ROOM, zero: null, spilled: false }); };
    return {
      setLiquid: (liquid) => fill({ liquid }), setVessel: (vessel) => fill({ vessel }), setStem: (stem) => fill({ stem }), setVolume: (volume) => fill({ volume }),
      setRise: (rise) => act({ rise }),
      setCorrect: (correct) => { act({ correct }); set({ analysis: analyse(get().rows, get()) }); },
      heat: () => { fsm.bath.send('HEAT'); act(); say('lit', 'info', 'The burner is under the bath', 'Give the bath a few minutes.'); },
      lower: () => { if (!fsm.flask.send('LOWER')) return; act(); say('lowered', 'info', 'The flask is in the bath', 'Watch the level: it moves before it rises.'); },
      lift: () => { if (!fsm.flask.send('LIFT')) return; act(); say('lifted', 'muted', 'Flask lifted out', ''); },
      coolBath: () => { fsm.bath.send('COOL'); act(); say('cooled', 'muted', 'Burner out: the bath cools', ''); },
      noteLevel: () => { const s = get(); const mm = Math.round(levelMm(s) + parallaxOf(s.eye, 1) + g() * 0.25); act({ zero: { mm, warm: Math.abs(s.tg - ROOM) > 0.5 } }); say('zero', 'ok', `Cold level at ${mm} mm`, ''); },
    };
  },
});
export const useExpansion = station.useStore;
export { STEMS, VESSELS };
