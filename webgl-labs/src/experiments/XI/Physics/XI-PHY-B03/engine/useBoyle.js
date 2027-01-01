import { createStation } from '../../../../../shared/station/createStation.js';
import { CFG, advance, analyse, drawHidden, freshBench, moving, readRow } from './boyle.js';

export const station = createStation({
  code: CFG.code, seed: 0x9ab3, hidden: drawHidden, fresh: freshBench, analyse, read: readRow, sub: 0.05,
  step: (s, dt) => advance(s, dt),
  extend: ({ get, act, say, g }) => ({
    setLimb: (aim) => { act({ aim }); },
    setMove: (move) => act({ move }),
    readBarometer: () => { const v = Math.round((get().hidden.H + g() * 0.03) * 10) / 10; act({ baro: v }); say('baro', 'ok', `Barometer: ${v.toFixed(1)} cm of mercury`, ''); },
    wait: () => { const s = get(); if (moving(s)) { act(); say('moving', 'warn', 'The limb is still moving', ''); return; } s.advance(60); act(); say('waited', 'muted', 'A minute has passed', 'The gas is back at room temperature.'); },
  }),
});
export const useBoyle = station.useStore;
