import { createStation, parallaxOf } from '../../../../../shared/station/createStation.js';
import { CALS, ROOM, SOLIDS, advance, analyse, capacities, drawHidden, freshBench } from './mixtures.js';

const BLOCK = { initial: 'cold', states: { cold: { on: { HEAT: 'heating', RESET: 'cold' } }, heating: { on: { MOVE: 'moving', RESET: 'cold' } }, moving: { on: { IN: 'mixing', RESET: 'cold' } }, mixing: { on: { RESET: 'cold' } } } };
const round = (v, lc) => Math.round(v / lc) * lc;

export const station = createStation({
  code: 'XI-PHY-B07', seed: 0x9ab7b, hidden: drawHidden, fresh: freshBench, analyse, sub: 0.25, machines: { block: BLOCK },
  read: (s, { g }) => {
    if (s.theta1 === null || s.theta2 === null || s.thetaF === null) return { refuse: ['notes', 'Note all three temperatures', 'The water before, the block just before moving it, and the highest the mixture reaches.'] };
    const m = (v) => Math.round((v * s.hidden.mass + g() * 0.005) * 100) / 100;
    const ms = m(s.solidMass); const mw = m(s.waterMass); const cal = CALS[s.cal];
    const heat = (mw * 4.186 + (s.useWE ? (cal.mass * cal.c) / 1000 : 0)) * (s.thetaF.v - s.theta1.v);
    const sh = (heat / (ms * (s.theta2.v - s.thetaF.v))) * 1000;
    return {
      row: {
        n: s.rows.length + 1, key: s.solid, solid: SOLIDS[s.solid].label, ms, mw, t2: s.theta2.v, t1: s.theta1.v, tf: s.thetaF.v, rise: +(s.thetaF.v - s.theta1.v).toFixed(1), s: Math.round(sh),
        truth: { slow: s.transfer === 'slow', early: s.thetaF.early, late: s.thetaF.late, unsteady: s.theta2.unsteady, we: s.useWE, warmStart: Math.abs(s.theta1.v - ROOM) > 8, unstirred: !s.stirred },
      },
    };
  },
  step: (s, dt, { fsm }) => { const { patch, event } = advance(s, dt); if (event) fsm.block.send(event); return patch; },
  extend: ({ get, act, say, g, fsm }) => {
    const renew = (patch) => { fsm.block.send('RESET'); const s = { ...get(), ...patch }; act({ ...patch, ts: ROOM, th: ROOM, tw: s.waterStart, twr: s.waterStart, moved: 0, mixing: 0, theta1: null, theta2: null, thetaF: null, peak: null }); };
    return {
      setSolid: (solid) => renew({ solid }), setCal: (cal) => renew({ cal }), setSolidMass: (solidMass) => renew({ solidMass }), setWaterMass: (waterMass) => renew({ waterMass }),
      setHeater: (heater) => renew({ heater }), setWaterStart: (waterStart) => renew({ waterStart }), setTransfer: (transfer) => act({ transfer }), setStirred: (stirred) => act({ stirred }),
      setUseWE: (useWE) => act({ useWE }),
      heat: () => { if (!fsm.block.send('HEAT')) { act(); say('used', 'warn', 'Start a fresh run first', 'The block is already in the water.'); return; } act(); say('heating', 'info', 'The block is in the steam heater', 'Wait for its thermometer to stop rising.'); },
      noteWater: () => { const s = get(); if (s.block === 'mixing' || s.block === 'moving') { act(); say('late1', 'warn', 'Too late', 'The water temperature is noted before the block goes in.'); return; } const v = +round(s.twr + parallaxOf(s.eye, 0.1) + g() * 0.03, 0.1).toFixed(1); act({ theta1: { v } }); say('t1', 'ok', `Water: ${v.toFixed(1)} °C`, ''); },
      move: () => {
        const s = get(); if (s.block !== 'heating') { act(); say('heatfirst', 'warn', 'Heat the block first', ''); return; }
        const v = +round(s.th + parallaxOf(s.eye, 0.5) + g() * 0.1, 0.5).toFixed(1);
        fsm.block.send('MOVE'); act({ theta2: { v, unsteady: s.heater - s.th > 0.6 }, moved: 0 }); say('moving', 'info', `Block at ${v.toFixed(1)} °C, on its way`, '');
      },
      noteHighest: () => {
        const s = get(); if (s.block !== 'mixing') { act(); say('nomix', 'warn', 'Nothing is mixing yet', ''); return; }
        const v = +round(s.twr + parallaxOf(s.eye, 0.1) + g() * 0.03, 0.1).toFixed(1); const { Cs, Cw, Cc } = capacities(s);
        const early = (Cs * (s.ts - s.tw)) / (Cs + Cw + Cc) > 0.15; const late = !early && (s.peak ?? s.twr) - s.twr > 0.2;
        act({ thetaF: { v, early, late } }); say('tf', 'ok', `Highest so far: ${v.toFixed(1)} °C`, '');
      },
      again: () => renew({}),
    };
  },
});
export const useMixtures = station.useStore;
