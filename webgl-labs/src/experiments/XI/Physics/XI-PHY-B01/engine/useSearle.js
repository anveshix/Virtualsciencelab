import { createStation } from '../../../../../shared/station/createStation.js';
import { CFG, WIRES, advance, analyse, area, drawHidden, freshBench, readRow, snaps } from './searle.js';

const WIRE = { initial: 'intact', states: { intact: { on: { SNAP: 'snapped' } }, snapped: {} }, on: { FIT: 'intact' } };

export const station = createStation({
  code: CFG.code, seed: 0x9ab1, hidden: drawHidden, fresh: freshBench, analyse, read: readRow, sub: 0.02, machines: { wire: WIRE },
  step: (s, dt) => (s.wire === 'snapped' ? null : advance(s, dt)),
  extend: ({ get, set, act, say, g, rnd, fsm }) => {
    const turn = (screw) => { const s = get(); const v = Math.min(8, Math.max(0, Math.round(screw * 1000) / 1000)); act({ screw: v, lastTurn: v === s.screw ? s.lastTurn : v > s.screw ? 1 : -1 }); };
    const newWire = (patch) => { fsm.wire.send('FIT'); act({ ext: 0, kink: 0, set: 0, load: 0, gauges: [], zeroGauge: null, L: null, ...patch }); set({ analysis: analyse(get().rows, get()) }); };
    return {
      setMaterial: (material) => { newWire({ material }); say('wire', 'info', `A new ${WIRES[material].label.toLowerCase()} wire is fitted`, 'Both wires carry the 1 kg dead load.'); },
      setLoad: (load) => {
        const s = get();
        if (s.wire === 'snapped') { act(); say('snapped', 'bad', 'The wire has snapped', 'Fit a new wire.'); return; }
        if (snaps(s, load)) { fsm.wire.send('SNAP'); act({ load }); say('snap', 'bad', 'The wire snapped', `${load} kg was more than it could bear: the weights are in the sand box.`); return; }
        act({ load });
      },
      setScrew: turn,
      up: () => turn(get().screw + 0.01),
      down: () => turn(get().screw - 0.01),
      freshWire: () => { newWire({}); say('refit', 'ok', 'A fresh wire is fitted', 'Straighten it before you start.'); },
      measureL: () => { const L = Math.round((get().hidden.L + g() * 0.001) * 1000) / 1000; act({ L }); say('len', 'ok', `Length of the wire: ${L.toFixed(3)} m`, ''); },
      gauge: () => {
        const s = get(); const here = s.hidden.d[s.material] + 0.004 * Math.sin(s.hidden.wobble + s.gauges.length * 2.1) + (rnd() - 0.5) * 0.004;
        const v = Math.round((here + s.hidden.gaugeZero) * 100) / 100; act({ gauges: [...s.gauges, v].slice(-6) }); say('gauge', 'ok', `Screw gauge reads ${v.toFixed(2)} mm`, '');
      },
      gaugeShut: () => { const v = Math.round((get().hidden.gaugeZero + g() * 0.002) * 100) / 100; act({ zeroGauge: v }); say('zeroed', 'ok', `Jaws closed on nothing: ${v >= 0 ? '+' : ''}${v.toFixed(2)} mm zero error`, ''); },
    };
  },
});
export const useSearle = station.useStore;
