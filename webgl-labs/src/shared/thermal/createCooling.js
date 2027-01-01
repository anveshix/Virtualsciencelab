/** A bench where something hot is left to cool and its thermometer is read by hand or on a timer. The lab supplies the heat balance. */
import { createStation, parallaxOf } from '../station/createStation.js';
import { gaussian, mulberry32 } from '../numerics.js';
import { readTo, roomAt } from './cooling.js';

const RUN = { initial: 'ready', states: { ready: { on: { START: 'cooling', RESET: 'ready' } }, cooling: { on: { START: 'cooling', RESET: 'ready' } } } };

/**
 * `physics(state, dt)` → patch for one step of cooling (temperatures, lag). `row(state, reading, room)` → the row's own fields.
 * `apparatus` → the visible state of an unused bench; changing an apparatus setting needs a fresh pour.
 */
export function createCooling({ code, seed, apparatus, physics, start, row, analyse, leastCount = () => 0.5, extend = () => ({}), machines = {}, hidden = () => ({}) }) {
  const noise = mulberry32(seed ^ 0x5a5a);
  const fresh = () => ({ ...apparatus, clock: 0, auto: 0, nextAuto: 0, run: 0, reading: apparatus.room });

  /** One reading of both thermometers, as a notebook row. */
  const take = (s, how) => {
    const lc = leastCount(s);
    const reading = +readTo(s.reading + parallaxOf(s.eye, lc) + gaussian(noise) * lc * 0.15, lc).toFixed(2);
    const room = +readTo(roomAt(s.room, s.clock) + gaussian(noise) * 0.05, 0.5).toFixed(1);
    return { id: `${s.run}:${s.rows.length + 1}`, n: s.rows.length + 1, run: s.run, time: Math.round(s.clock), min: +(s.clock / 60).toFixed(2), temp: reading, room, excess: +(reading - room).toFixed(2), how, ...row(s, reading, room) };
  };

  return createStation({
    code, seed, hidden, fresh, analyse, sub: 0.5, machines: { pot: RUN, ...machines }, keep: ['run'],
    read: (s) => (s.pot !== 'cooling' ? { refuse: ['cold', 'Start the run first', 'Fill the vessel and start the clock.'] } : { row: take(s, 'by hand') }),
    step: (s, dt, api) => {
      if (s.pot !== 'cooling') return null;
      const p = { clock: s.clock + dt, ...physics({ ...s }, dt, api) };
      if (s.auto > 0 && p.clock >= s.nextAuto - 1e-9) {
        const now = { ...s, ...p };
        const rows = [...s.rows, take(now, `every ${s.auto} s`)];
        p.rows = rows; p.analysis = analyse(rows, now); p.nextAuto = s.nextAuto + s.auto;
      }
      return p;
    },
    extend: (api) => {
      const { get, act, say, fsm, set } = api;
      const empty = (patch) => { fsm.pot.send('RESET'); act({ ...patch, clock: 0, reading: patch.room ?? get().room }); };
      return {
        apply: (patch) => empty(patch),
        begin: () => {
          const s = get(); const run = s.run + 1;
          fsm.pot.send('START'); act({ ...start(s), clock: 0, run, nextAuto: s.auto });
          say('started', 'info', 'The clock is running', s.auto > 0 ? `The thermometers are read every ${s.auto} s.` : 'Read the thermometer when you wish.');
          if (get().auto > 0) { const now = get(); const rows = [...now.rows, take(now, `every ${now.auto} s`)]; set({ rows, analysis: analyse(rows, now), nextAuto: now.auto }); }
        },
        setAuto: (auto) => { const s = get(); act({ auto, nextAuto: Math.ceil((s.clock + 1e-9) / (auto || 1)) * (auto || 1) }); },
        ...extend(api),
      };
    },
  });
}
