/** The multimeter model: what each function does to what it touches. Run: node src/shared/dmm/verify.mjs */
import { measure, POSITIONS, RANGES, positionOf, rangeOf, junctionV, BEEP_BELOW } from './meter.js';
import { lcdCells, GLYPHS } from './face.js';

let failed = 0; let n = 0;
const check = (ok, msg) => { n += 1; if (!ok) { failed += 1; console.log(`  ✗ ${msg}`); } };
const cal = { gain: { vdc: 0.002, vac: -0.003, aac: 0.004, ohm: 0.001, cont: 0, diode: 0 }, zero: { vdc: 1, vac: 1, aac: 0, ohm: 1, cont: 0, diode: 0 }, lead: 0.3 };
const M = (func, range, extra = {}) => ({ func, range, jack: func === 'aac' ? 'A' : 'VΩ', cal, noise: 0, ...extra });
const num = (o) => parseFloat(o.text);
const res = (R) => ({ kind: 'res', R }); const wire = (R) => ({ kind: 'wire', R });
const cell = { kind: 'source', E: 1.53, R: 0.4 }; const dc9 = { kind: 'source', E: 9, R: 0.5 }; const ac12 = { kind: 'source', E: 12, R: 0.2, ac: true };
const lamp = { kind: 'loop', E: 12, Rs: 1.2, R: 47.5, ac: true };
const Si = { vf1: 0.62, n: 1.8, rs: 0.3 }; const Ge = { vf1: 0.24, n: 1.4, rs: 4, leakG: 1 / 90e3 }; const Red = { vf1: 1.82, n: 2.0, rs: 8 };
const dev = (d, polarity) => ({ kind: 'device', dev: d, polarity });

/* the dial */
check(POSITIONS.length === 16 && new Set(POSITIONS.map((p) => `${p.func}${p.range}`)).size === 16, 'sixteen distinct dial positions');
check(POSITIONS.every((p) => positionOf(p.func, p.range) === p.k), 'every position is found again from its function and range');
check(Object.entries(RANGES).every(([f, rs]) => rs.every((r) => r.max >= 1 && r.lc > 0 && r.fs / r.lc >= 100)), 'every range has a least count and at least a hundred counts');

/* resistance */
let o = measure(M('ohm', 1), res(471.3));
check(Math.abs(num(o) * 1000 - 471.3) < 3 && o.unit === 'kΩ', `470 Ω reads ${o.text} kΩ on the 2 kΩ range, within its gain and lead error`);
o = measure(M('ohm', 3), res(471.3)); check(num(o) <= 0.7 && num(o) >= 0.4, `on the 200 kΩ range the same resistor reads ${o.text} kΩ: resolution is lost`);
check(measure(M('ohm', 0), res(471.3)).overload, 'a 470 Ω resistor overloads the 200 Ω range');
o = measure(M('ohm', 3), res(46600)); check(Math.abs(num(o) - 46.7) < 0.4, `47 kΩ reads ${o.text} kΩ on 200 kΩ`);
check(measure(M('ohm', 1), cell).overload && measure(M('ohm', 1), cell).live, 'the ohms range on a live cell is overloaded and flagged live');
check(measure(M('ohm', 1), ac12).live, 'the ohms range on a live supply is flagged live');
check(num(measure({ ...M('ohm', 1), cal: { ...cal, gain: { ohm: 0.05 } } }, res(500))) > num(measure({ ...M('ohm', 1), cal: { ...cal, gain: { ohm: 0 } } }, res(500))) * 1.04, 'a gain error in the unit shows in the reading');
check(num(measure(M('ohm', 1), { kind: 'res', R: 1000, rp: 1000 })) * 1000 < 520 && num(measure(M('ohm', 1), { kind: 'res', R: 1000, rp: 1000 })) * 1000 > 480, 'fingers across both legs (1 kΩ in parallel) halve a 1 kΩ reading');

/* voltage */
o = measure(M('vdc', 0), cell); check(Math.abs(num(o) - 1.53) < 0.02, `the dry cell reads ${o.text} V on the 2 V range`);
o = measure(M('vdc', 2), cell); check(num(o) >= 1 && num(o) <= 4 && o.text.indexOf('.') < 0, `on 250 V the cell reads ${o.text}: no decimals, resolution lost`);
check(measure(M('vdc', 0), dc9).overload, '9 V overloads the 2 V range');
o = measure(M('vac', 1), ac12); check(Math.abs(num(o) - 12) < 0.2, `12 V AC reads ${o.text} V on V∼`);
o = measure(M('vdc', 1), ac12); check(Math.abs(num(o)) <= 0.02, `V⎓ on an AC supply reads ${o.text}: almost nothing`);
o = measure(M('vac', 1), dc9); check(Math.abs(num(o)) <= 0.04, `V∼ on a DC supply reads ${o.text}`);
o = measure(M('vac', 1), lamp, 'parallel'); check(Math.abs(num(o) - 11.7) < 0.2, `across the lamp the supply’s own resistance costs some of the 12 V (${o.text} V)`);
o = measure(M('vac', 1), lamp, 'series'); check(num(o) > 11.8, 'the meter as a voltmeter in a broken loop reads the whole supply');
check(num(measure(M('vdc', 1), { kind: 'source', E: 5, R: 2e6 })) < 4.2, 'a 2 MΩ source reads low: the meter is 10 MΩ');

/* current */
o = measure(M('aac', 1), lamp, 'series'); check(Math.abs(num(o) - 0.245) < 0.01 && !o.blow, `the lamp circuit reads ${o.text} A in line on the 10 A range`);
o = measure(M('aac', 0), lamp, 'series'); check(o.overload && !o.blow, 'its 245 mA overloads the 200 mA range but does not blow the 315 mA fuse');
o = measure(M('aac', 0), lamp, 'parallel'); check(o.blow, 'the mA range across the lamp is a short circuit: the fuse blows');
o = measure(M('aac', 1), ac12, 'parallel'); check(o.blow, 'the 10 A range across the supply blows the fuse');
o = measure(M('aac', 1), cell, 'parallel'); check(!o.blow && num(o) === 0, 'A∼ across a cell: 0.8 A flows but A∼ cannot read a direct current');
o = measure(M('aac', 1, { jack: 'VΩ' }), lamp, 'series'); check(o.breaks && num(o) === 0, 'the dial on A∼ with the lead in the VΩ socket breaks the circuit and reads nothing');
o = measure(M('vdc', 2, { jack: 'A' }), dc9); check(o.blow, 'the lead left in the A socket with the dial on V⎓ shorts a 9 V supply: the fuse blows');
o = measure(M('aac', 1, { blown: true }), lamp, 'series'); check(o.breaks && num(o) === 0, 'a blown fuse opens the circuit and the current ranges read zero');
o = measure(M('vdc', 1, { blown: true }), dc9); check(Math.abs(num(o) - 9) < 0.2, 'a blown fuse does not stop a voltage range');
check(measure(M('aac', 1), lamp, 'parallel').amps > 7, 'across the lamp on the 10 A range the lamp is shorted and 7–8 A flows');

/* continuity */
o = measure(M('cont', 0), wire(0.21)); check(o.beep && num(o) < 2, `a good lead buzzes (${o.text} Ω, lead resistance included)`);
o = measure(M('cont', 0), wire(1e12)); check(!o.beep && o.overload, 'a broken lead does not');
check(!measure(M('cont', 0), res(470)).beep, 'a 470 Ω resistor does not buzz');
check(measure(M('cont', 0), res(BEEP_BELOW - 10)).beep && !measure(M('cont', 0), res(BEEP_BELOW + 20)).beep, 'the buzzer’s threshold is 50 Ω');

/* diode range and junctions */
o = measure(M('diode', 0), dev(Si, 'forward')); check(Math.abs(num(o) - 0.62) < 0.01, `silicon: ${o.text} V forward`);
check(Math.abs(num(measure(M('diode', 0), dev(Red, 'forward'))) - 1.83) < 0.02, 'a red LED: about 1.8 V forward');
check(Math.abs(num(measure(M('diode', 0), dev(Ge, 'forward'))) - 0.244) < 0.01, 'germanium: about 0.24 V');
check(['forward', 'reverse'].every((p) => measure(M('diode', 0), dev({ open: true }, p)).overload), 'an open diode reads OL both ways');
check(measure(M('diode', 0), dev(Si, 'reverse')).overload, 'a good diode reads OL reversed');
o = measure(M('diode', 0), dev({ short: true }, 'forward')); check(num(o) < 0.01 && !o.overload, 'a shorted junction reads nearly zero');
o = measure(M('diode', 0), dev({ short: true }, 'reverse')); check(num(o) < 0.01 && !o.overload, 'and reads the same reversed');
check(['forward', 'reverse'].every((p) => measure(M('ohm', 3), dev(Si, p)).overload), 'the ohms range never turns on a silicon junction: OL both ways');
check(['forward', 'reverse'].every((p) => measure(M('ohm', 3), dev(Red, p)).overload), 'nor an LED');
o = measure(M('ohm', 3), dev(Ge, 'forward')); const r = measure(M('ohm', 3), dev(Ge, 'reverse')); check(!o.overload && !r.overload && num(r) > num(o) * 4, `germanium on 200 kΩ: ${o.text} forward, ${r.text} reversed (it leaks)`);
check(Math.abs(junctionV(Si, 1e-3) - 0.6203) < 0.001, 'junctionV is the junction’s drop at 1 mA plus the bulk');
o = measure(M('diode', 0), res(470)); check(Math.abs(num(o) - 0.47) < 0.02, `a 470 Ω resistor on the diode range reads ${o.text} V (1 mA through it)`);

/* capacitors: the reading climbs with time */
const capRead = (C, rleak, k, t, extra = {}) => measure(M('ohm', k), { kind: 'cap', C, rleak, t, vc0: 0, ...extra });
const big = [0, 0.4, 0.8, 1.2, 1.6].map((t) => capRead(1e-3, 1e7, 1, t));
check(num(big[0]) < 0.05 && big.slice(0, 4).every((x, i) => i === 0 || num(x) > num(big[i - 1]) || x.overload), 'a 1000 µF capacitor on the 2 kΩ range reads a rising resistance');
check(capRead(1e-3, 1e7, 1, 5).overload, 'and ends at OL');
check(capRead(1e-6, 1e8, 1, 0.4).overload, 'a 1 µF capacitor has charged before the first display on the 2 kΩ range: OL at once, the kick is missed');
const small = [0, 0.4, 0.8, 1.2].map((t) => capRead(1e-6, 1e8, 4, t)); check(num(small[0]) < 0.01 && num(small[1]) > 0.1 && (small[3].overload || num(small[3]) > num(small[1])), 'on the 2 MΩ range its kick can be watched');
check(!capRead(1e-6, 1e8, 4, 30, { rp: 1.5e6 }).overload, 'fingers on both legs put a body across the capacitor: it no longer reads OL');
o = measure(M('diode', 0), { kind: 'cap', C: 1e-3, rleak: 1e7, t: 1, vc0: 0 }); check(num(o) > 0.5 && num(o) < 1.5, `on the diode range a 1000 µF capacitor climbs at about 1 V/s (${o.text} V at 1 s)`);
check(capRead(1e-3, 1e7, 1, 0.6, { vc0: 0.3 }).counts > capRead(1e-3, 1e7, 1, 0.6).counts, 'a capacitor that still holds charge (in the same sense) reads higher from the start');

/* the display */
const cells = lcdCells('1.534'); check(cells.length === 5 && cells.filter((c) => c.dot).length === 1 && cells[1].dot, 'the decimal point sits after the digit before it');
check(lcdCells('OL').map((c) => c.ch).join('') === '   OL', 'OL is right-aligned');
check(Object.keys(GLYPHS).every((k) => /^[a-g]*$/.test(GLYPHS[k])), 'glyphs use segments a–g only');
check(measure(M('off', 0), res(470)).off, 'off shows nothing');
check(measure(M('ohm', 1), { kind: 'open' }).overload && measure(M('vdc', 1), { kind: 'open' }).text === '0.01', 'probes in the air: OL on ohms, a little zero offset on volts');
check(num(measure(M('vdc', 1), cell)) === num(measure({ ...M('vdc', 1), noise: 0 }, cell)), 'the same inputs give the same display');
check(measure({ ...M('vdc', 0), noise: 3 }, cell).text !== measure({ ...M('vdc', 0), noise: -3 }, cell).text, 'the last digit follows the meter’s noise');

console.log(failed ? `\n${failed} of ${n} checks FAILED` : `\nDMM VERIFIED\n\n${n} checks passed.`);
process.exit(failed ? 1 : 0);
