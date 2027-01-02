import { createStation, parallaxOf } from '../../../../../shared/station/createStation.js';
import { advance, analyse, column, drawHidden, freshBench, readRow } from './resonance.js';

const FORK = { initial: 'silent', states: { silent: { on: { STRIKE: 'ringing' } }, ringing: { on: { STRIKE: 'ringing', FADE: 'silent', RESET: 'silent' } } } };

export const station = createStation({
  code: 'XI-PHY-B10', seed: 0x9ab8, hidden: drawHidden, fresh: freshBench, analyse, sub: 0.05, machines: { tuning: FORK },
  read: (s, api) => readRow(s, api, parallaxOf(s.eye, 0.3)),
  step: (s, dt, { fsm }) => { const { patch, faded } = advance(s, dt); if (faded) fsm.tuning.send('FADE'); return patch; },
  extend: ({ get, act, say, fsm }) => {
    const hush = (patch) => { fsm.tuning.send('RESET'); act({ ...patch, ring: 0 }); };
    return {
      setFork: (fork) => hush({ fork }),
      setTemp: (temp) => act({ temp }),
      setCoarse: (coarse) => act({ coarse }),
      setFine: (fine) => act({ fine }),
      setResonance: (resonance) => act({ resonance }),
      strike: () => { fsm.tuning.send('STRIKE'); act({ ring: 1 }); say('struck-fork', 'info', 'The fork is ringing', 'Move the water while you listen.'); },
      columnNow: () => column(get()),
    };
  },
});
export const useResonance = station.useStore;
