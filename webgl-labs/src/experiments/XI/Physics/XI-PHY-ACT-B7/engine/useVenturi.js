import { createStation } from '../../../../../shared/station/createStation.js';
import { CFG, THROATS, advance, analyse, drawHidden, flow, freshBench, readRow } from './venturi.js';

const CYLINDER = { initial: 'empty', states: { empty: { on: { CATCH: 'filling' } }, filling: { on: { FULL: 'full' } }, full: { on: { CATCH: 'filling' } } }, on: { EMPTY: 'empty' } };

export const station = createStation({
  code: CFG.code, seed: 0x9ab7, hidden: drawHidden, fresh: () => ({ ...freshBench(), caught: 0 }), analyse, read: readRow, sub: 0.05, machines: { cylinder: CYLINDER },
  step: (s, dt, { fsm, g }) => {
    const p = advance(s, dt);
    if (s.cylinder === 'filling') {
      const caught = s.caught + dt; p.caught = caught; p.volume = flow(s) * Math.min(caught, CFG.collectSeconds);
      if (caught >= CFG.collectSeconds - 1e-9) { const V = Math.round(flow(s) * CFG.collectSeconds + g() * 0.8); fsm.cylinder.send('FULL'); p.volume = V; p.collected = V / CFG.collectSeconds; }
    }
    return p;
  },
  extend: ({ get, act, say, fsm }) => {
    const reflow = (patch) => { fsm.cylinder.send('EMPTY'); act({ ...patch, collected: null, volume: 0, caught: 0 }); };
    return {
      setOpening: (opening) => reflow({ opening }),
      setThroat: (throat) => { reflow({ throat, bubble: true }); say('fitted', 'info', `Throat ${THROATS[throat].label} fitted`, 'Check that the two surfaces stand level with the valve closed.'); },
      setManometer: (manometer) => reflow({ manometer }),
      clear: () => { act({ bubble: false }); say('cleared', 'ok', 'Tubing tapped: the bubble has gone', ''); },
      collect: () => {
        const s = get();
        if (s.cylinder === 'filling') { act(); return; }
        if (flow(s) <= 0) { act(); say('closed', 'warn', 'The valve is closed', 'Open it before catching the water.'); return; }
        fsm.cylinder.send('CATCH'); act({ volume: 0, caught: 0, collected: null });
      },
    };
  },
});
export const useVenturi = station.useStore;
