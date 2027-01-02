import { createStation, parallaxOf } from '../../../../../shared/station/createStation.js';
import { PAIRS, ROOM, SCALES, advance, analyse, drawHidden, freshBench, tipNow } from './bimetal.js';

const BURNER = { initial: 'out', states: { out: { on: { LIGHT: 'lit' } }, lit: { on: { DOUSE: 'out' } } } };

export const station = createStation({
  code: 'XI-PHY-ACT-B2', seed: 0x9ac2, hidden: drawHidden, fresh: freshBench, analyse, sub: 0.25, machines: { burner: BURNER },
  read: (s, { g }) => {
    if (s.zero === null) return { refuse: ['nozero', 'Note the cold position first', 'Where the tip sits before any heating is what the deflection is measured from.'] };
    const lc = SCALES[s.scale];
    const pos = Math.round((tipNow(s) + parallaxOf(s.eye, lc) + g() * lc * 0.15) / lc) * lc;
    const dT = Math.round(s.th - ROOM); const deflection = +(pos - s.zero.pos).toFixed(2);
    if (dT < 3) return { refuse: ['cold', 'Heat the strip first', 'There is nothing to measure at room temperature.'] };
    const target = s.burner === 'lit' ? ROOM + s.flame : ROOM;
    return {
      row: {
        n: s.rows.length + 1, key: `${s.pair}@${s.length}@${s.thickness}`, pair: PAIRS[s.pair].label, dT, length: s.length, thickness: s.thickness, deflection, lc, perK: +(deflection / dT).toFixed(4),
        truth: { warmZero: s.zero.warm, unsteady: Math.abs(target - s.T) > 2, bent: s.bent > 0 },
      },
    };
  },
  step: (s, dt) => advance(s, dt),
  extend: ({ get, act, say, fsm, g }) => {
    const fit = (patch) => { fsm.burner.send('DOUSE'); act({ ...patch, T: ROOM, th: ROOM, bent: 0, zero: null }); };
    return {
      setPair: (pair) => fit({ pair }), setLength: (length) => fit({ length }), setThickness: (thickness) => fit({ thickness }),
      setScale: (scale) => act({ scale, zero: null }),
      setFlame: (flame) => act({ flame }),
      light: () => { fsm.burner.send('LIGHT'); act(); say('lit', 'info', 'The flame is on the strip', 'Wait for the thermometer to stop rising.'); },
      douse: () => { fsm.burner.send('DOUSE'); act(); say('doused', 'muted', 'Flame out: the strip cools', ''); },
      noteZero: () => { const s = get(); const lc = SCALES[s.scale]; const pos = Math.round((tipNow(s) + parallaxOf(s.eye, lc) + g() * lc * 0.15) / lc) * lc; act({ zero: { pos: +pos.toFixed(2), warm: s.T - ROOM > 2 } }); say('zero', 'ok', `Tip at ${pos.toFixed(1)} mm`, ''); },
    };
  },
});
export const useBimetal = station.useStore;
