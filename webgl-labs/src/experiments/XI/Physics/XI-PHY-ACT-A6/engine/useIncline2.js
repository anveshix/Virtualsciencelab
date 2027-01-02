import { createStation } from '../../../../../shared/station/createStation.js';
import { CFG, TRACKS, advance, analyse, drawHidden, freshBench, readRow, release, seenMark } from './incline2.js';

const BALL = { initial: 'held', states: { held: { on: { RELEASE: 'rolling' } }, rolling: { on: { REST: 'rest' } }, rest: {} }, on: { HOLD: 'held' } };

export const station = createStation({
  code: CFG.code, seed: 0x9a46, hidden: drawHidden, fresh: freshBench, analyse, read: readRow, sub: 0.002, machines: { ball: BALL },
  step: (s, dt, { fsm }) => { const { patch, event } = advance(s, dt); if (event) fsm.ball.send(event); return patch; },
  extend: ({ get, act, say, g, fsm }) => {
    const hold = (extra = {}) => { fsm.ball.send('HOLD'); act({ s: -release({ ...get(), ...extra }), v: 0, top: null, ...extra }); };
    return {
      setMark: (mark) => hold({ mark }),
      setTheta1: (theta1) => hold({ theta1 }),
      setTheta2: (theta2) => hold({ theta2 }),
      setTrack: (track) => { hold({ track }); say('track', 'info', `The ${TRACKS[track].label} track is on the boards`, ''); },
      setScrew: (screw) => hold({ screw }),
      setGentle: (gentle) => act({ gentle }),
      hold: () => hold(),
      let: () => {
        const s = get();
        if (s.ball !== 'held') { act(); say('not-held', 'warn', 'Hold the ball at the mark first', ''); return; }
        const pushed = s.gentle === 'pushed';
        act({ v: pushed ? 0.22 : 0, markRead: seenMark(s), seen: g() * 0.35, gentleShot: s.gentle, top: null, shots: s.shots + 1 });
        fsm.ball.send('RELEASE');
        say('released', 'info', pushed ? 'Pushed off' : 'Released from rest', 'Watch the highest point on the far board.');
      },
      weigh: () => { const w = Math.round(get().hidden.mass * 100000) / 100; act({ weighed: w }); say('weighed', 'ok', `The ball weighs ${w.toFixed(2)} g`, ''); },
    };
  },
});
export const useIncline2 = station.useStore;
