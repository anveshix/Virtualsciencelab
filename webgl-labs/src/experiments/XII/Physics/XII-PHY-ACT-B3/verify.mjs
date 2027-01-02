/** The LDR bench driven as a student would. Run: node src/experiments/XII/Physics/XII-PHY-ACT-B3/verify.mjs */
import { useLab } from './engine/useLdr.js';
import { BULBS, CELLS, THERMAL, cellTarget, fitLine, idealR, offsetOf, separation } from './engine/ldr.js';
import { shownValue } from '../../../../shared/dmm/bench.js';
import { DISTANCES, WAIT, rangeFor } from './robot.mjs';

let failed = 0; let n = 0;
const check = (ok, msg) => { n += 1; if (!ok) { failed += 1; console.log(`  ✗ ${msg}`); } else if (process.env.VERBOSE) console.log(`  ✓ ${msg}`); };
const S = () => useLab.getState();
const wait = (sec) => S().advance(sec);
const fresh = () => { S().reset(); S().clearNotebook(); };
const bench = ({ room = 'dark', bulb = 'lamp40', cell = 'gl5528', ref = 'centre', lamp = true } = {}) => {
  if (S().lamp === 'on') S().switchLamp(); S().setRoom(room); S().setBulb(bulb); S().setCell(cell); S().setRef(ref); S().setFunc('ohm'); if (S().probes === 'apart') S().touch(); if (lamp) S().switchLamp();
};
const slide = (cm, sec = WAIT) => { S().setDistance(cm); wait(sec); };
const take = (cm, sec = WAIT) => { slide(cm, sec); S().setRange(rangeFor(S().Rcell * 1.05)); wait(1.6); return S().record(); };
const notebook = (ds = DISTANCES, sec = WAIT) => { S().clearNotebook(); for (const d of ds) take(d, sec); return S().analysis; };
const slopeOf = (pts) => fitLine(pts).slope;

fresh(); const H = S().hidden;
/* the draw */
check(Object.entries(CELLS).every(([k, c]) => H.cells[k].gamma >= c.gamma[0] && H.cells[k].gamma <= c.gamma[1] && H.cells[k].R10 >= c.R10[0] && H.cells[k].R10 <= c.R10[1]), 'each cell’s γ and R at 10 lux lie in its window');
check(H.rooms.lit > 20 * H.rooms.dim && H.rooms.dim > 5 * H.rooms.dark && H.rooms.dark < 0.6, `room light: ${H.rooms.lit.toFixed(0)} lux lit, ${H.rooms.dim.toFixed(1)} dim, ${H.rooms.dark.toFixed(2)} blacked out`);
check(S().lamp === 'off' && S().probes === 'apart' && S().func === 'off' && S().room === 'lit', 'a new bench: lamp off, meter off and unclipped, room lights on');
check(Math.abs(S().Rcell / idealR(H, 'gl5528', 'lamp40', 'lit', 1e9) - 1) < 0.002, `the cell starts in equilibrium with the room: ${(S().Rcell / 1000).toFixed(2)} kΩ`);

/* the meter and the cell */
S().setFunc('ohm'); S().touch(); wait(1);
S().setRange(2); wait(1); const lit = shownValue(S().shown); check(Math.abs(lit / S().Rcell - 1) < 0.03, `the lit room alone: ${S().shown.text} ${S().shown.unit} on 20 kΩ`);
S().setRoom('dark'); wait(60); S().setRange(4); wait(1.2); const dark = shownValue(S().shown);
check(dark > 100e3 && dark < 600e3 && dark > 50 * lit, `the same cell blacked out, lamp off: ${(dark / 1e3).toFixed(0)} kΩ: the room light was doing almost all of it`);
S().setRange(3); wait(1.2); check(S().shown.overload, 'and that is OL on the 200 kΩ range');

/* the lamp, the carriage, and how long each takes */
S().switchLamp(); wait(0.6); check(S().fil > 0.95 && S().lamp === 'on', 'the filament is up to glow in half a second');
S().setDistance(120); const p0 = S().pos; wait(1); check(Math.abs(S().pos - p0) > 0.4 && Math.abs(S().pos - p0) < 0.5 && Math.abs(S().aim - S().pos) > 0.1, 'the carriage is pushed at about 0.45 m/s: half way in a second');
S().setBulb('lamp15'); check(S().bulb === 'lamp40' && S().message?.key === 'hot', 'a bulb cannot be changed with the lamp on');
wait(60);
const settle = (from, to, tol) => { slide(from, 80); S().setDistance(to); let t = 0; while (t < 90) { wait(0.2); t += 0.2; const Rt = cellTarget(S().hidden, S()); const Rph = 1 / (S().G1 + S().G2); if (Math.abs(S().aim - S().pos) < 1e-6 && Math.abs(Rph / Rt - 1) < tol) break; } return t; };
const tDark = settle(20, 120, 0.05); const tBright = settle(120, 20, 0.05);
check(tDark > 1.6 * tBright && tBright > 2 && tDark < 60, `to within 5 %: ${tBright.toFixed(1)} s when it gets brighter, ${tDark.toFixed(1)} s when it gets darker`);
const tailAfter = (sec) => { slide(20, 80); S().setDistance(120); wait(2.3 + sec); return 1 / (S().G1 + S().G2) / cellTarget(S().hidden, S()) - 1; };
const t5 = tailAfter(5); const t40 = tailAfter(40);
check(t5 < -0.1 && Math.abs(t40) < 0.02, `the slow tail: R is still ${(-t5 * 100).toFixed(0)} % low 5 s after a big move away from the lamp, and ${(Math.abs(t40) * 100).toFixed(1)} % off after 40 s`);

/* the law of the bench, without noise */
const ds = DISTANCES; const Rss = (room, bulb, cell, d) => idealR(H, cell, bulb, room, (d + offsetOf(H, cell, bulb, 'front')) / 100);
const g = H.cells.gl5528.gamma; const sTrue = slopeOf(ds.map((d) => [Math.log10(d + offsetOf(H, 'gl5528', 'lamp40', 'front')), Math.log10(Rss('dark', 'lamp40', 'gl5528', d))]));
check(Math.abs(sTrue / (2 * g) - 1) < 0.01, `R ∝ (true separation)^2γ in a blacked-out room: slope ${sTrue.toFixed(3)} for 2γ = ${(2 * g).toFixed(3)}`);
const sFront = slopeOf(ds.map((d) => [Math.log10(d), Math.log10(Rss('dark', 'lamp40', 'gl5528', d))])); const sCentre = slopeOf(ds.map((d) => [Math.log10(d + 0.2), Math.log10(idealR(H, 'gl5528', 'lamp40', 'dark', (d + offsetOf(H, 'gl5528', 'lamp40', 'centre') + 0.2) / 100))]));
check(sFront / sTrue > 0.85 && sFront / sTrue < 0.95, `reading d at the front of the bulb: the slope is ×${(sFront / sTrue).toFixed(3)} of 2γ`);
check(sCentre / sTrue > 0.97, 'at the centre of the bulb it is within 3 %');
const sLit = slopeOf(ds.map((d) => [Math.log10(d), Math.log10(Rss('lit', 'lamp40', 'gl5528', d))])); check(sLit < 0.7 * sFront, `room lights on flatten it: slope ${sLit.toFixed(2)} against ${sFront.toFixed(2)}`);
check(Math.abs(Rss('dark', 'lamp15', 'gl5528', 50) / Rss('dark', 'lamp90', 'gl5528', 50) / ((H.bulbs.lamp90.I / H.bulbs.lamp15.I) ** g) - 1) < 0.08, 'the 90 W lamp gives lower R than the 15 W one by about (I₉₀/I₁₅)^γ');

/* mains, heat */
slide(50, 60); const samples = []; for (let k = 0; k < 90; k += 1) { wait(2); samples.push(S().Rcell); }
const mean = samples.reduce((a, b) => a + b) / samples.length; const sd = Math.sqrt(samples.reduce((a, b) => a + (b - mean) ** 2, 0) / samples.length) / mean;
check(sd > 0.008 && sd < 0.06, `the mains drift moves R by ${(sd * 100).toFixed(1)} % rms at a fixed distance over three minutes`);
S().switchLamp(); wait(400); S().setBulb('lamp90'); S().switchLamp(); slide(10, 2); const T0 = S().T; wait(120); const T1 = S().T;
check(T1 - T0 > 7 && T1 < 22 && THERMAL.alpha * T1 > 0.02, `a 90 W lamp at 10 cm warms the cell ${T1.toFixed(1)} K in two minutes: R lower by ${(THERMAL.alpha * T1 * 100).toFixed(1)} %`);
S().switchLamp(); wait(300); check(S().T < 0.4 * T1, 'and it cools again with the lamp off');

/* the meter's ranges */
fresh(); bench({ room: 'dark' }); slide(10, 60); const Rn = S().Rcell; S().setRange(0); wait(1.2); check(S().shown.overload, `${Rn.toFixed(0)} Ω is OL on the 200 Ω range`);
S().setRange(1); wait(1.2); check(!S().shown.overload && S().shown.unit === 'kΩ' && /^\d\.\d\d\d$/.test(S().shown.text), `and reads ${S().shown.text} kΩ (three digits) on the 2 kΩ range`);
S().setRange(2); wait(1.2); check(/^\d\.\d\d$/.test(S().shown.text), `and ${S().shown.text} kΩ (two) on 20 kΩ`);
const r20 = S().record(); check(r20.truth.coarse && r20.truth.issues.some((i) => /digits were lost/.test(i)), 'a row taken on 20 kΩ says the digits were lost');

/* what cannot be recorded */
S().lift(); S().record(); check(S().message?.key === 'not-on' && S().rows.length === 1, 'the meter must be on the cell');
S().touch(); S().setFunc('vdc'); wait(1); S().record(); check(S().message?.key === 'wrong-function', 'it must be on an ohms range'); S().setFunc('ohm'); S().setRange(1); wait(1);
S().switchLamp(); S().record(); check(S().message?.key === 'lamp-off', 'the lamp must be on'); S().switchLamp();
S().setDistance(60); wait(0.5); S().record(); check(S().message?.key === 'moving', 'the carriage must have stopped');
wait(40); S().setRange(0); wait(1.2); S().record(); check(S().message?.key === 'overload', 'OL is not a reading'); S().setRange(2);

/* what is written down */
fresh(); bench({ room: 'dark', ref: 'front' }); S().setEye('centre'); let r = take(30); const pointer = S().pos * 100;
check(Math.abs(r.d - pointer) < 0.06 && r.setup.includes('bulb front') && r.logD === Math.log10(r.d).toFixed(3), `d as read at the front pointer: ${r.d} cm for ${pointer.toFixed(1)}`);
S().setRef('centre'); r = take(30); check(Math.abs(r.d - (pointer + BULBS.lamp40.radius)) < 0.06, `at the centre pointer: ${r.d} cm (a bulb-radius more)`);
S().setEye('left'); r = take(30); check(Math.abs(r.d - (pointer + 3 - 0.15)) < 0.06, 'an eye off to one side shifts the reading by the parallax'); S().setEye('centre');
fresh(); bench({ room: 'dark' }); slide(20, 60); S().setDistance(120); wait(1.2); S().setRange(2); wait(0.6); r = S().record(); check(r === null && S().message?.key === 'moving', 'a reading taken while the carriage is still sliding is refused');
wait(1.6); S().setRange(2); wait(0.8); r = S().record(); check(r && r.truth.lag > 0.2 && r.truth.issues.some((i) => /not settled/.test(i)), `a reading 4.2 s after a move away: the cell is still ${((r?.truth.lag ?? 0) * 100).toFixed(0)} % off and the row says so`);

/* whole notebooks */
fresh(); bench({ room: 'dark', ref: 'centre' }); let a = notebook(); const gTrue = S().hidden.cells.gl5528.gamma;
check(a.used === 13 && Math.abs(a.gamma / gTrue - 1) < 0.035 && a.r2 > 0.995, `a careful notebook (dark, bulb centre): γ = ${a.gamma.toFixed(3)} ± ${a.gammaSE.toFixed(3)} for ${gTrue.toFixed(3)}, R² ${a.r2.toFixed(4)}`);
check(a.flags.length === 0 && a.clean >= 12, `and nothing to flag (${a.flags.join(' | ')}) · clean rows ${a.clean}`);
fresh(); bench({ room: 'dark', ref: 'front' }); a = notebook();
check(a.gamma / gTrue > 0.84 && a.gamma / gTrue < 0.96 && a.flags.some((f) => /front of the bulb/.test(f)), `reading at the front of the bulb: γ = ${a.gamma.toFixed(3)}, ${((1 - a.gamma / gTrue) * 100).toFixed(0)} % low, and it is flagged`);
const off = a.offset; const trueOff = offsetOf(S().hidden, 'gl5528', 'lamp40', 'front');
check(off && off.lo <= trueOff + 0.3 && off.hi >= trueOff - 0.3 && Math.abs(off.gamma / gTrue - 1) < 0.06, `allowing an offset recovers it: x₀ ${off?.x0} cm (${off?.lo} to ${off?.hi}) for ${trueOff.toFixed(2)}, γ = ${off?.gamma.toFixed(3)}`);
fresh(); bench({ room: 'lit', ref: 'centre' }); a = notebook();
check(a.gamma < 0.8 * gTrue && a.flags.some((f) => /Room light supplied/.test(f)), `room lights on: γ = ${a.gamma.toFixed(3)} and the room is blamed (${(a.shareFar * 100).toFixed(0)} % of the light at ${a.dmax} cm)`);
fresh(); bench({ room: 'dim', ref: 'centre' }); a = notebook(); check(a.flags.some((f) => /Room light supplied/.test(f)) && a.gamma < gTrue, `curtains half drawn still shows: γ = ${a.gamma.toFixed(3)}`);
fresh(); bench({ room: 'dark', ref: 'centre' }); a = notebook(DISTANCES, 3); check(a.flags.some((f) => /not settled/.test(f)) && a.clean < 8, `no waiting: ${a.flags.find((f) => /not settled/.test(f))?.slice(0, 40)}… · clean rows ${a.clean} of ${a.used}`);
fresh(); bench({ room: 'dark', ref: 'centre' }); a = notebook([40, 45, 50, 55, 60]); check(a.flags.some((f) => /at least a factor of three/.test(f)) && a.flags.some((f) => /at least five|readings: take at least five/.test(f)) === false, 'five readings over a factor of 1.5: the range is flagged');
fresh(); bench({ room: 'dark', ref: 'centre' }); a = notebook([20, 40, 80]); check(a.flags.some((f) => /take at least five/.test(f)), 'three readings are too few');
fresh(); bench({ room: 'dark', ref: 'centre' }); for (const d of [20, 30, 40, 60, 80]) take(d); S().setBulb('lamp40'); S().switchLamp(); S().setBulb('lamp90'); S().switchLamp(); take(60); take(80); a = S().analysis;
check(a.used === 5 && a.flags.some((f) => /mixes 2 different set-ups/.test(f)), 'two lamps in one notebook: only the larger set is fitted, and it says so');
S().reveal(); check(S().revealed, 'the truth is shown only after reveal');
fresh(); check(S().hidden.cells.gl5528.gamma === H.cells.gl5528.gamma && S().hidden.bulbs.lamp40.I === H.bulbs.lamp40.I, 'the same bench is the same bench');

console.log(failed ? `\n${failed} of ${n} checks FAILED` : `\nXII-PHY-ACT-B3 VERIFIED\n\n${n} checks passed.`);
process.exit(failed ? 1 : 0);
