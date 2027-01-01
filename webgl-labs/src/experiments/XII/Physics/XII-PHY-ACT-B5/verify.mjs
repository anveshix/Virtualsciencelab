/** XII-PHY-ACT-B5 — single-slit diffraction, on the store. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { SLITS, SOURCES, brightness, fresnelNumber, intensity, minimum, secondaryPeak, visibility } from './engine/slit.js';
import { useLab } from './engine/useSlit.js';
import { careful, take } from './robot.mjs';

const v = verifier('XII-PHY-ACT-B5');
const get = () => useLab.getState();
const lam = 652e-9;

/* The physics: far field is sinc²; fringes are equal but for the central one, which is twice as wide. */
v.close(minimum(0.1e-3, lam, 3, 1), (lam * 3) / 0.1e-3, 1e-4 * 0.02, 'the first minimum is at λD/a in the far field');
v.close(minimum(0.1e-3, lam, 3, 2) / minimum(0.1e-3, lam, 3, 1), 2, 0.002, 'the second is twice as far: the central band is twice the width of the others');
v.close(secondaryPeak(0.1e-3, lam, 3), 0.0472, 0.001, 'the first side maximum is 4.7 % of the centre');
v.close(intensity(0, 0.1e-3, lam, 3), 1, 1e-3, 'the centre of a narrow slit at a distance is the reference brightness');
v.close(intensity(1.3 * (lam * 3) / 0.1e-3, 0.1e-3, lam, 3), (Math.sin(Math.PI * 1.3) / (Math.PI * 1.3)) ** 2, 0.003, 'and the shape is sinc² of π a y / λD');
v.check(fresnelNumber(0.4e-3, lam, 0.5) < 0.5 && minimum(0.4e-3, lam, 0.5, 1) > 0.998 * (lam * 0.5) / 0.4e-3, 'even the widest slit at the shortest distance has its minima where λD/a puts them');
v.check(visibility('red', 'lit') < 1.3 && visibility('red', 'dark') > 3 && visibility('sodium', 'dim') < 1.3 && visibility('sodium', 'dark') > 1.5, 'stray light hides the side fringes and a lamp needs a darker room than a laser');
v.check(brightness(0, 1, 0.0005) < 0.05 && brightness(1, 1, 0.0005) === 1, 'the dark fringe is dark in a dark room');

/* The bench. */
get().reset(); get().clearNotebook();
v.check(get().record() === null && get().message.key === 'noreads', 'nothing to record before anything is read');
get().setWhich('L'); get().readIt(); v.check(get().reads.L !== null && get().record() === null, 'one cursor is not enough');
get().setRuler(1); get().setCurL(300); get().readIt(); const l1 = get().reads.L.v; v.check(Number.isInteger(l1), `a 1 mm ruler reads whole millimetres (${l1})`);
get().setRuler(0.2); get().setCurL(300); get().readIt(); v.check(Math.abs(get().reads.L.v * 5 - Math.round(get().reads.L.v * 5)) < 1e-6, 'a 0.2 mm ruler reads in fifths of a millimetre');
get().setRuler(1); let moved = 0; for (let k = 0; k < 30; k += 1) { get().setCurL(300 + k * 3); get().setEye('centre'); get().readIt(); const c = get().reads.L.v; get().setEye('left'); get().readIt(); if (get().reads.L.v !== c) moved += 1; }
v.check(moved > 3 && moved < 27, `an eye off to one side shifts some readings by a whole division and not others (${moved} of 30)`); get().setEye('centre');
get().setWhich('R'); get().setCurR(200); get().readIt(); v.check(get().record() === null && get().message.key === 'order', 'a right-hand reading left of the left-hand one is refused');
get().setSlit('a040'); v.check(get().reads.L === null, 'changing the slit clears readings taken with the old one');

/* Careful work. */
let a = careful(get);
v.check(a.n === 6 && !a.flags.length, `a careful run is not faulted (${a.flags.join(' | ')})`);
const truthLam = SOURCES.red.nm + get().hidden.trim.red;
v.close(a.lam, truthLam, truthLam * 0.04, `λ from the mean of the readings (${a.lam.toFixed(1)} nm against ${truthLam.toFixed(1)})`);
v.close(a.lamSlope, truthLam, truthLam * 0.04, `and from the slope of w against D/a (${a.lamSlope.toFixed(1)} nm)`);
v.check(a.narrower === true, 'the narrower slit gave the wider pattern');
const w = (slit) => get().rows.find((r) => r.a === SLITS[slit].nominal && r.D === 1.5)?.w;
v.close(w('a005') / w('a010'), 2, 0.12, `halving the slit doubles the pattern (${(w('a005') / w('a010')).toFixed(2)})`);
a = careful(get, { source: 'green' }); v.close(a.lam, 532 + get().hidden.trim.green, 532 * 0.04, `green light gives a shorter wavelength (${a.lam.toFixed(1)} nm)`);
a = careful(get, { source: 'blue' }); v.close(a.lam, 447 + get().hidden.trim.blue, 447 * 0.04, `blue shorter still (${a.lam.toFixed(1)} nm)`);
a = careful(get, { source: 'sodium' }); v.close(a.lam, 589.3, 589.3 * 0.04, `the sodium lamp, in a dark room (${a.lam.toFixed(1)} nm)`);

/* The ways it goes wrong. */
a = careful(get, { room: 'lit', how: 'edge' }); v.check(a.flags.some((f) => /stray light/.test(f)) && a.lam < truthLam * 0.95, `a lit room: cursors land on the edge of the bright band and λ reads low (${a.lam.toFixed(0)} nm)`);
a = careful(get, { how: 'edge' }); v.check(a.flags.some((f) => /not on the centres/.test(f)) && a.lam < truthLam * 0.95, `the edge of the bright band, even in the dark, is named (${a.lam.toFixed(0)} nm)`);
a = careful(get, { ruler: 1, grid: [['a040', 0.5], ['a040', 1], ['a020', 0.5], ['a040', 1.5]] }); v.check(a.flags.some((f) => /least count/.test(f)), 'a 1 mm ruler on a 2 mm pattern is named');
a = careful(get, { grid: [['a010', 1.5]] }); v.check(a.flags.some((f) => /Only 1 reading/.test(f)), 'one reading is too few');
a = careful(get, { grid: [['a010', 1], ['a010', 1.5], ['a010', 2], ['a010', 2.5]] }); v.check(a.flags.some((f) => /Only one slit/.test(f)), 'one slit only is named');
get().reset(); get().clearNotebook(); take(get, { slit: 'a010', dist: 1.5, source: 'red' }); take(get, { slit: 'a010', dist: 1.5, source: 'green' }); v.check(get().analysis.flags.some((f) => /different light sources/.test(f)), 'two colours in one notebook are named');
v.done();
