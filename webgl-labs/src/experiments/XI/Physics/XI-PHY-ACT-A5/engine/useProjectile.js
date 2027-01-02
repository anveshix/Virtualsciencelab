import { createStation } from '../../../../../shared/station/createStation.js';
import { CFG, advance, analyse, drawHidden, freshBench, readRow, trueAngle } from './projectile.js';

const LAUNCH = { initial: 'ready', states: { ready: { on: { FIRE: 'flying' } }, flying: { on: { LAND: 'ready' } } } };

export const station = createStation({
  code: CFG.code, seed: 0x9a45, hidden: drawHidden, fresh: freshBench, analyse, read: readRow, sub: 1 / 600, machines: { launch: LAUNCH },
  step: (s, dt, { fsm }) => { const { patch, event } = advance(s, dt); if (event) fsm.launch.send(event); return patch; },
  extend: ({ get, act, say, g, fsm, set }) => ({
    setAngle: (angle) => act({ angle }),
    setSpring: (spring) => act({ spring }),
    setScrew: (screw) => act({ screw }),
    fire: () => {
      const s = get();
      if (s.launch !== 'ready') { act(); say('flying', 'warn', 'The ball is still in the air', ''); return; }
      const u = s.hidden.speed[s.spring] * (1 + g() * s.hidden.jitter); const a = (trueAngle(s, g() * s.hidden.play) * Math.PI) / 180;
      act({ flight: { x: 0, y: 0, vx: u * Math.cos(a), vy: u * Math.sin(a), t: 0, apex: 0, angle: s.angle, spring: s.spring } });
      fsm.launch.send('FIRE');
      say('fired', 'info', `Fired at ${s.angle}°, spring ${s.spring}`, '');
    },
    note: () => { const s = get(); const r = get().record(); if (r) set({ read: s.shots.at(-1).id }); },
    clearMarks: () => { act({ shots: [], read: 0 }); say('paper', 'muted', 'Fresh carbon paper laid', ''); },
  }),
});
export const useProjectile = station.useStore;
