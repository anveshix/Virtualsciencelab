import { createStation } from '../../../../../shared/station/createStation.js';
import { AGENTS, LATE_MM, OILS, analyse, filmMm, separationS, typeOf } from './emulsion.js';

const TUBE = { initial: 'empty', states: { empty: { on: { FILL: 'filled' } }, filled: { on: { SHAKE: 'standing', NEW: 'empty' } }, standing: { on: { STOP: 'timed', NEW: 'empty' } }, timed: { on: { NEW: 'empty' } } } };
export const LC = { w1: 1, w05: 0.5, w01: 0.1 };
const blank = { tSep: 0, standS: 0, watchS: null, filmAtStop: 0, dropped: false, called: 'unsaid' };

export const station = createStation({
  code: 'XII-CHE-A03', seed: 0x12a3, sub: 1, speed: 10, analyse, machines: { tube: TUBE },
  fresh: () => ({ oil: 'mustard', agent: 'soap', pct: 1, shake: 30, scale: 'w1', ...blank }),
  step: (s, dt) => (s.tube === 'standing' || s.tube === 'timed' ? { standS: s.standS + dt } : {}),
  read: (s) => {
    if (s.tube !== 'timed') return { refuse: ['nowatch', 'Stop the watch at the first film of oil', 'Then record the tube.'] };
    return {
      row: {
        n: s.rows.length + 1, oil: OILS[s.oil].label, oilKey: s.oil, agent: AGENTS[s.agent].label, agentKey: s.agent, pct: s.agent === 'none' ? 0 : s.pct, shake: s.shake, timeS: s.watchS,
        type: s.dropped && s.called !== 'unsaid' ? s.called : '—',
        truth: { early: s.filmAtStop <= 0, late: s.filmAtStop > LATE_MM, wrongType: s.dropped && s.called !== 'unsaid' && s.called !== typeOf(s.agent, s.agent === 'none' ? 0 : s.pct) },
      },
    };
  },
  extend: ({ get, act, say, fsm, g }) => {
    const renew = (patch = {}) => { if (!fsm.tube.matches('empty')) fsm.tube.send('NEW'); act({ ...patch, ...blank }); };
    return {
      setOil: (oil) => renew({ oil }), setAgent: (agent) => renew({ agent }), setPct: (pct) => renew({ pct }), setShake: (shake) => renew({ shake }), newTube: () => { renew(); say('new', 'muted', 'A clean tube', ''); },
      setScale: (scale) => act({ scale }),
      fill: () => { if (!fsm.tube.send('FILL')) { act(); say('full', 'muted', 'The tube is already filled', ''); return; } act(); say('fill', 'info', 'Equal volumes of oil and water', 'Now shake it.'); },
      shakeTube: () => {
        const s = get();
        if (!fsm.tube.send('SHAKE')) { act(); say('shake', 'warn', s.tube === 'empty' ? 'Fill the tube first' : 'Already shaken', ''); return; }
        act({ tSep: separationS({ ...s, pct: s.agent === 'none' ? 0 : s.pct }) * (1 + g() * 0.03), standS: 0 }); say('stand', 'info', 'Stood in the rack', 'Watch the top. Stop the watch at the first film of oil.');
      },
      stopWatch: () => {
        const s = get();
        if (!fsm.tube.send('STOP')) { act(); say('stop', 'muted', 'No tube is being timed', ''); return; }
        const lc = LC[s.scale]; const t = Math.round((s.standS + Math.abs(g()) * 0.3) / lc) * lc;
        act({ watchS: +t.toFixed(1), filmAtStop: filmMm(s.standS, s.tSep) }); say('timed', 'ok', `Stopped at ${t.toFixed(s.scale === 'w1' ? 0 : 1)} s`, '');
      },
      dropTest: () => { const s = get(); if (s.tube !== 'standing' && s.tube !== 'timed') { act(); say('drop', 'muted', 'Make an emulsion first', ''); return; } act({ dropped: true }); say('drop', 'info', 'A drop into water and a drop into oil', 'See where it mixes freely.'); },
      setCalled: (called) => act({ called }),
    };
  },
});
export const useEmulsion = station.useStore;
