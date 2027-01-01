import { createStation } from '../../../../../shared/station/createStation.js';
import { BALLS, advance, analyse, drawHidden, fluidFor, freshBench, readRow, terminalVelocity } from './stokes.js';

const DROP = { initial: 'ready', states: { ready: { on: { DROP: 'falling', FLOAT: 'floating' } }, falling: { on: { LAND: 'landed', RESET: 'ready' } }, landed: { on: { RESET: 'ready' } }, floating: { on: { RESET: 'ready' } } } };
const WATCH = { initial: 'zero', states: { zero: { on: { START: 'running' } }, running: { on: { STOP: 'stopped', ZERO: 'zero' } }, stopped: { on: { ZERO: 'zero' } } } };

export const station = createStation({
  code: 'XI-PHY-B05', seed: 0x9ab5, hidden: drawHidden, fresh: freshBench, analyse, read: readRow, sub: 0.01, machines: { drop: DROP, watch: WATCH },
  step: (s, dt, { fsm }) => { const { patch, event } = advance(s, dt); if (event) fsm.drop.send(event); return patch; },
  extend: ({ get, act, say, g, rnd, fsm }) => {
    const clear = (patch = {}) => { fsm.drop.send('RESET'); fsm.watch.send('ZERO'); act({ y: 0, v: 0, elapsed: 0, startAt: null, stopAt: null, released: false, ...patch }); };
    const pick = (patch) => { const s = { ...get(), ...patch }; clear({ ...patch, gauge: 'ball' in patch ? null : s.gauge, dTrue: BALLS[s.ball].d * s.hidden.dScale[s.ball] }); };
    return {
      setLiquid: (liquid) => pick({ liquid }),
      setBall: (ball) => pick({ ball }),
      setTube: (tube) => pick({ tube }),
      setUpper: (upper) => act({ upper, startAt: null, stopAt: null }),
      setFall: (fall) => act({ fall, stopAt: null }),
      setTemp: (temp) => pick({ temp }),
      setRelease: (release) => pick({ release }),
      setPrep: (prep) => pick({ prep }),
      screwGauge: () => { const s = get(); const v = Math.round((s.dTrue * 1000 + s.hidden.zeroError + g() * 0.003) * 100) / 100; act({ gauge: v }); say('gauge', 'ok', `Screw gauge: ${v.toFixed(2)} mm`, 'Read the sleeve and the thimble in the picture.'); },
      letGo: () => {
        const s = get(); clear({ dTrue: BALLS[s.ball].d * s.hidden.dScale[s.ball], bubble: s.prep === 'dry' ? 0.03 + rnd() * 0.07 : 0, released: true, v: Math.sqrt(2 * 9.81 * 0.01) });
        const now = get(); if (fluidFor(now).weight <= 0) { fsm.drop.send('FLOAT'); act({ v: 0 }); say('floats', 'warn', 'The sphere floats', 'It is less dense than the liquid: choose another.'); return; }
        fsm.drop.send('DROP'); say('dropped', 'info', 'Released', 'Watch for it at the upper band.');
      },
      startWatch: () => { const s = get(); if (!fsm.watch.send('START')) return; act({ elapsed: 0, startAt: { y: s.y, v: s.v } }); },
      stopWatch: () => { const s = get(); if (!fsm.watch.send('STOP')) return; act({ stopAt: { y: s.y, v: s.v } }); },
      zeroWatch: () => { if (!fsm.watch.send('ZERO')) return; act({ elapsed: 0, startAt: null, stopAt: null }); },
      vTerminal: () => terminalVelocity(get()),
    };
  },
});
export const useStokes = station.useStore;
