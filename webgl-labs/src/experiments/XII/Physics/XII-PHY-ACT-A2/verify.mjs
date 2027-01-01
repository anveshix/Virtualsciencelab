/** The multimeter bench driven as a student would: readings, mistakes and what they cost. Run: node src/experiments/XII/Physics/XII-PHY-ACT-A2/verify.mjs */
import { useLab } from './engine/useMeter.js';
import { lampLevel, truthOf } from './engine/points.js';

let failed = 0; let n = 0;
const check = (ok, msg) => { n += 1; if (!ok) { failed += 1; console.log(`  ✗ ${msg}`); } };
const S = () => useLab.getState();
const put = (o) => { for (const [k, v] of Object.entries(o)) { const a = { target: 'setTarget', func: 'setFunc', range: 'setRange', jack: 'setJack', connection: 'setConnection' }[k]; S()[a](v); } };
const take = (o) => { put(o); S().touch(); S().record(); const r = S().rows.at(-1); S().lift(); return r; };
const num = (r) => parseFloat(r.text);
const fresh = () => { S().reset(); S().clearNotebook(); };

fresh(); const h = S().hidden; const T = truthOf(h);
let r = take({ target: 'resistor', func: 'ohm', range: 1 });
check(r.truth.valid && Math.abs(num(r) * 1000 / h.R1 - 1) < 0.02, `470 Ω on the 2 kΩ range: ${r.reading}, valid`);
check(r.rangeLabel === '2 kΩ' && r.funcLabel === 'Ω' && r.connLabel === 'Across it', 'the row carries the function, range and connection as set');
r = take({ func: 'ohm', range: 0 }); check(r.overload && !r.truth.valid, 'the 200 Ω range is overloaded by it and the row is invalid');
r = take({ range: 3 }); check(r.truth.coarse && /digits are lost/.test(r.truth.issue), `on 200 kΩ the display is ${r.reading}: the digits are lost, and the row says so`);

/* time: the display is a new sample every few tenths of a second */
put({ target: 'resistor', func: 'ohm', range: 1 }); S().touch();
const seen = new Set(); for (let k = 0; k < 24; k += 1) { S().advance(0.4); seen.add(S().shown.text); }
check(seen.size >= 2, `the last digit flutters: ${[...seen].join(' ')}`);
S().lift();

/* the wrong function and the right one */
r = take({ target: 'supplyAc', func: 'vdc', range: 1 }); check(!r.truth.valid && Math.abs(num(r)) < 0.05 && /not dead|cannot see|does not see/.test(r.truth.issue), `V⎓ on the AC supply reads ${r.text}: invalid, and the note says it is not dead`);
r = take({ func: 'vac', range: 1 }); check(r.truth.valid && Math.abs(num(r) / T.supplyAc.V - 1) < 0.03, `V∼ reads ${r.text} V for ${T.supplyAc.V.toFixed(2)}`);
r = take({ target: 'supplyDc', func: 'vdc', range: 0 }); check(r.overload && !r.truth.valid, '9 V on the 2 V range: OL, not a value');
r = take({ func: 'vdc', range: 1 }); check(r.truth.valid && Math.abs(num(r) / T.supplyDc.V - 1) < 0.02, `and ${r.text} V on the 20 V range`);
r = take({ target: 'battery', func: 'vdc', range: 0 }); check(r.truth.valid && Math.abs(num(r) / T.battery.V - 1) < 0.02, `the dry cell: ${r.text} V`);

/* live ohms */
put({ target: 'battery', func: 'ohm', range: 1 }); S().touch();
check(S().shown.live && S().shown.overload, 'the ohms range on a live cell: flagged live, OL');
S().record(); r = S().rows.at(-1); check(!r.truth.valid && r.live && /live/.test(r.truth.issue), 'the row says the circuit was live'); S().lift();

/* the lamp circuit: in line, and the ways of getting it wrong */
put({ target: 'lampCircuit', connection: 'series', func: 'aac', jack: 'A', range: 1 });
check(lampLevel(S()) === 0, 'broken at the link, waiting for the meter: the lamp is dark');
S().touch(); check(lampLevel(S()) === 1 && S().fuse === 'intact', 'the meter in line with the lead in A: the lamp lights'); S().record(); r = S().rows.at(-1);
check(r.truth.valid && Math.abs(num(r) / T.lampCircuit.I - 1) < 0.09, `the lamp current is ${r.reading} for ${(T.lampCircuit.I).toFixed(3)} A`);
S().lift(); put({ range: 0 }); S().touch(); check(S().shown.overload && S().fuse === 'intact', '245 mA overloads 200 mA but spares the fuse'); S().lift();
put({ jack: 'VΩ', range: 1 }); S().touch(); check(lampLevel(S()) === 0 && num(S().shown) < 0.03, 'the dial on A∼ with the lead still in VΩ: the lamp goes out and the meter reads zero');
S().record(); check(!S().rows.at(-1).truth.valid, 'that reading is invalid'); S().lift();
put({ jack: 'A', connection: 'parallel', range: 1 }); S().touch(); check(S().fuse === 'intact' && lampLevel(S()) === 0 && parseFloat(S().shown.text) > 7, 'the 10 A range across the lamp shorts it: 7–8 A, and the lamp is out');
S().lift();

/* the fuse */
put({ target: 'supplyAc', connection: 'parallel', func: 'aac', jack: 'A', range: 1 }); S().touch();
check(S().fuse === 'blown' && S().blows === 1, 'A∼ across the AC supply: the fuse blows, once'); check(S().message?.key === 'blown', 'the bench says so');
S().record(); r = S().rows.at(-1); check(!r.truth.valid && num(S().shown) < 0.03, 'every current range now reads zero'); S().lift();
put({ target: 'lampCircuit', connection: 'series' }); S().touch(); check(lampLevel(S()) === 0 && num(S().shown) < 0.03, 'with the fuse blown the meter in line is a break: the lamp stays out'); S().lift();
S().replaceFuse(); check(S().fuse === 'intact', 'a new fuse restores it');
put({ target: 'supplyDc', connection: 'parallel', func: 'vdc', range: 2, jack: 'A' }); S().touch(); check(S().fuse === 'blown' && S().blows === 2, 'the lead left in the A socket with the dial on V⎓ blows it again across a 9 V supply'); S().lift(); S().replaceFuse(); put({ jack: 'VΩ' });
check(S().probes === 'apart' && (S().touch(), S().touch(), S().probes === 'touching'), 'the probes are a machine: touching twice changes nothing'); S().lift();

/* continuity */
put({ jack: 'VΩ' }); r = take({ target: 'goodWire', func: 'cont' }); check(r.truth.valid && r.beep && !r.truth.wrongVerdict, 'the sound lead buzzes');
r = take({ target: 'brokenWire' }); check(r.truth.valid && !r.beep && r.overload, 'the suspect lead does not: open');
check(S().analysis.functions >= 4, `functions used correctly so far: ${S().analysis.used.join(', ')}`);

/* what the notebook says */
const a = S().analysis; const flags = a.flags.join(' | ');
check(/live circuit|live/.test(flags) && /OL/.test(flags) && /fuse blew/.test(flags) && /could not|cannot see|not dead/.test(flags), `the flags name the mistakes: ${a.flags.length} of them`);
check(a.wrong === 7 && a.valid === 7 && a.blows === 2, `valid ${a.valid}, wrong ${a.wrong}, blows ${a.blows}`);
S().reveal(); check(S().revealed, 'the truth is shown only after reveal');

/* reproducible */
fresh(); const h2 = S().hidden; check(h2.R1 === h.R1 && h2.cal.lead === h.cal.lead, 'the same bench gives the same hidden values');
fresh(); check(S().fuse === 'intact' && S().probes === 'apart' && S().func === 'off' && S().blows === 0, 'a fresh bench has a whole fuse and the meter off');

console.log(failed ? `\n${failed} of ${n} checks FAILED` : `\nXII-PHY-ACT-A2 VERIFIED\n\n${n} checks passed.`);
process.exit(failed ? 1 : 0);
