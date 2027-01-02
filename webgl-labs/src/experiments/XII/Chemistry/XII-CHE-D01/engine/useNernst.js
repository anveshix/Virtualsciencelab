import { createStation, parallaxOf } from '../../../../../shared/station/createStation.js';
import { CONCS, METALS, METERS, advance, analyse, electrons, freshBench, quotient, settles } from './nernst.js';

const BRIDGE = { initial: 'out', states: { out: { on: { INSERT: 'in' } }, in: { on: { REMOVE: 'out' } } } };

export const station = createStation({
  code: 'XII-CHE-D01', seed: 0x12d1, fresh: freshBench, analyse, sub: 0.2, machines: { bridge: BRIDGE },
  step: (s, dt) => advance(s, dt),
  read: (s, { g }) => {
    if (s.bridge === 'out') return { refuse: ['open', 'The circuit is open', 'No salt bridge, no current, no e.m.f. Put it in with both ends under the surface.'] };
    const { lc } = METERS[s.meter];
    const seen = s.meter === 'coil' ? Math.max(0, Math.min(2, s.V + parallaxOf(s.eye, lc))) : s.V;
    const emf = +(Math.round((seen + g() * lc * 0.3) / lc) * lc).toFixed(3);
    const ratio = quotient(s);
    return {
      row: {
        n: s.rows.length + 1, cell: `${s.anode}-${s.cathode}-${s.medium}`, cellText: `${METALS[s.anode].label}|${METALS[s.cathode].label}`, anodeConc: s.anodeConc, cathodeConc: s.cathodeConc,
        ratio: +ratio.toPrecision(3), logRatio: +Math.log10(ratio).toFixed(3), emf, tempC: +s.T.toFixed(1),
        truth: {
          unsteady: Math.abs(s.V - settles(s)) > 0.002, tarnished: s.strips === 'tarnished', loaded: s.meter === 'coil', coarse: s.meter === 'coil',
          water: s.medium === 'water', reversed: emf < 0 || METALS[s.anode].E0 > METALS[s.cathode].E0,
        },
      },
    };
  },
  extend: ({ act, say, fsm }) => ({
    setAnode: (anode) => act({ anode }), setCathode: (cathode) => act({ cathode }), setAnodeConc: (anodeConc) => act({ anodeConc }), setCathodeConc: (cathodeConc) => act({ cathodeConc }),
    setMedium: (medium) => act({ medium }), setMeter: (meter) => act({ meter }), setStrips: (strips) => act({ strips }), setTarget: (target) => act({ target }),
    setBridge: (v) => { fsm.bridge.send(v === 'in' ? 'INSERT' : 'REMOVE'); act(); if (v === 'in') say('bridge', 'info', 'Salt bridge in', 'Let the meter settle before you read.'); },
  }),
});
export const useNernst = station.useStore;
export { CONCS, electrons };
