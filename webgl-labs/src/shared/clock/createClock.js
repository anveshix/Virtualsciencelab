/** The store of a clock-reaction bench: measure out, start, watch, stop, wash. */
import { createStation } from '../station/createStation.js';
import { CROSS, ROOM, advance, analyse, blueness, concentration, peroxide, totalMl, visibility } from './physics.js';

const FLASK = {
  initial: 'clean',
  states: {
    clean: { on: { START: 'running' } },
    running: { on: { STOP: 'used', WASH: 'clean' } },
    used: { on: { START: 'running', WASH: 'clean' } },
  },
};
const half = (v) => Math.round(v * 2) / 2;

export function createClock({ code, kind, seed }) {
  return createStation({
    code, seed, sub: 0.1, machines: { flask: FLASK }, analyse: (rows) => analyse(rows, kind),
    fresh: () => ({ kind, thio: 50, water: kind === 'thio' ? 0 : 10, acid: 5, ki: 10, h2o2: 10, target: ROOM, cross: 'bold', starch: 'fresh', T: ROOM, th: ROOM, product: 0, elapsed: 0, residue: 0, t0: ROOM, timed: null, vanishedAt: null, logged: true }),
    step: (s, dt) => advance(s, dt),
    read: (s, { set }) => {
      if (s.flask === 'running') return { refuse: ['running', 'Stop the watch first', 'A time is only a time once the watch has stopped.'] };
      if (s.timed === null) return { refuse: ['untimed', 'Nothing has been timed yet', 'Start a run and stop the watch when it changes.'] };
      if (s.logged) return { refuse: ['logged', 'That run is already in the notebook', 'Wash the flask and time another.'] };
      const time = +s.timed.time.toFixed(1); const tempC = half((s.t0 + s.timed.th) / 2);
      set({ logged: true });
      return {
        row: {
          n: s.rows.length + 1, ...(kind === 'thio' ? { thioVolume: s.thio, waterVolume: s.water } : { kiVolume: s.ki, waterVolume: s.water, h2o2Volume: s.h2o2, peroxide: +peroxide(s).toFixed(4) }),
          totalMl: totalMl(s), conc: +concentration(s).toFixed(4), tempC, time, rate: +(1 / time).toFixed(5),
          truth: {
            residue: s.residue > 0, early: s.timed.early, late: s.vanishedAt !== null && s.timed.time > s.vanishedAt * 1.15 + 1, fast: s.timed.speed >= 16,
            drift: Math.abs(s.t0 - s.timed.th) > 2, short: time < 10, stale: kind === 'iodine' && s.starch === 'stale', faint: kind === 'thio' && s.cross === 'faint',
          },
        },
      };
    },
    extend: ({ get, act, say, fsm }) => {
      /* A new mixture is a new run: the watch is zeroed and anything half-timed is thrown away. */
      const measure = (patch) => { if (fsm.flask.matches('running')) { fsm.flask.send('WASH'); } act({ ...patch, product: 0, elapsed: 0, timed: null, vanishedAt: null, logged: true }); };
      return {
        setThio: (thio) => measure({ thio }), setWater: (water) => measure({ water }), setAcid: (acid) => measure({ acid }), setKi: (ki) => measure({ ki }), setH2o2: (h2o2) => measure({ h2o2 }),
        setTarget: (target) => act({ target }), setCross: (cross) => act({ cross }), setStarch: (starch) => act({ starch }),
        start: () => {
          const s = get();
          const dirty = s.flask === 'used';
          if (!fsm.flask.send('START')) { act(); say('busy', 'warn', 'The reaction is already running', ''); return; }
          /* In the sulphur clock only the thiosulphate is warmed; the acid goes in at room temperature. */
          const T = s.kind === 'thio' ? ((s.thio + s.water) * s.T + s.acid * ROOM) / totalMl(s) : s.T;
          const th = +(s.th + (T - s.T)).toFixed(3);
          act({ T, th, t0: half(th), product: 0, elapsed: 0, residue: dirty ? 1 : 0, timed: null, vanishedAt: null, logged: false });
          say('go', 'info', s.kind === 'thio' ? 'Acid in, watch running' : 'Peroxide in, watch running', s.kind === 'thio' ? 'Look down through the flask at the cross.' : 'Watch for the colour.');
        },
        stop: () => {
          const s = get();
          if (!fsm.flask.send('STOP')) { act(); say('idle', 'muted', 'The watch is not running', ''); return; }
          const early = s.kind === 'thio' ? visibility(s) > 4 * 0.02 * CROSS[s.cross] : blueness(s) < 0.1;
          act({ timed: { time: s.elapsed, th: half(s.th), speed: s.speed, early } });
          say('stopped', 'ok', `Watch stopped at ${s.elapsed.toFixed(1)} s`, 'Record it, then wash the flask.');
        },
        wash: () => { if (!fsm.flask.send('WASH')) { act(); say('clean', 'muted', 'The flask is already clean', ''); return; } measure({ residue: 0 }); say('washed', 'muted', 'Flask washed and drained', ''); },
      };
    },
  });
}
