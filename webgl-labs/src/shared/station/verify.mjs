/** The station kit: what every bench built on it relies on. */
import { Euler, Vector3 } from 'three';
import { verifier } from './verifyKit.mjs';
import { createStation, parallaxOf, stationStatus } from './createStation.js';
import { DOWNWARD, UPRIGHT } from './orient.js';

const v = verifier('shared/station');
const turn = (x, y, z) => new Vector3(x, y, z).applyEuler(new Euler(...UPRIGHT, 'XYZ'));
v.check(turn(1, 0, 0).distanceTo(new Vector3(0, 1, 0)) < 1e-9, 'an upright part’s length points up');
v.check(turn(0, 1, 0).distanceTo(new Vector3(0, 0, 1)) < 1e-9, 'and its printed face looks at the viewer');
const hang = (x, y, z) => new Vector3(x, y, z).applyEuler(new Euler(...DOWNWARD, 'XYZ'));
v.check(hang(1, 0, 0).distanceTo(new Vector3(0, -1, 0)) < 1e-9 && hang(0, 1, 0).distanceTo(new Vector3(0, 0, 1)) < 1e-9, 'a hanging scale points down and faces the viewer');

const { useStore } = createStation({
  code: 'TEST', hidden: (rnd) => ({ x: rnd() }), fresh: () => ({ y: 0 }),
  read: (s) => (s.y ? { row: { n: s.rows.length + 1, y: s.y } } : { refuse: ['zero', 'Nothing there', ''] }),
  analyse: (rows) => ({ n: rows.length }), machines: { door: { initial: 'shut', states: { shut: { on: { OPEN: 'open' } }, open: {} }, on: { SHUT: 'shut' } } },
  extend: ({ act, fsm }) => ({ set1: () => act({ y: 1 }), open: () => fsm.door.send('OPEN') }),
});
const get = () => useStore.getState();
const first = get().hidden.x;
get().reveal();
v.check(!get().revealed && get().message.key === 'nothing-yet', 'true values stay hidden until something is recorded');
get().record();
v.check(get().rows.length === 0 && stationStatus(get(), () => null).key === 'zero', 'a refused reading adds no row and says why');
get().set1(); get().record(); get().open();
v.check(get().rows.length === 1 && get().analysis.n === 1 && get().door === 'open', 'a reading is analysed, and a machine’s state is mirrored into the store');
get().reset();
v.check(get().door === 'shut' && get().y === 0 && get().rows.length === 1 && get().hidden.x === first, 'a fresh bench resets machines and state, keeps the notebook, and redraws the same truths');
v.check(parallaxOf('left', 2) === -2 && parallaxOf('right', 2) === 2 && parallaxOf('centre', 2) === 0, 'parallax has a side');
const clashes = (over) => { try { createStation({ code: 'CLASH', fresh: () => ({ mode: 'a' }), read: () => null, ...over }); return ''; } catch (e) { return e.message; } };
v.check(/used twice.*mode/.test(clashes({ extend: () => ({ mode: () => {} }) })), 'an action named like a field is refused');
v.check(/used twice.*mode/.test(clashes({ machines: { mode: { initial: 'a', states: { a: {} } } } })), 'and so is a machine named like a field');
v.done();
