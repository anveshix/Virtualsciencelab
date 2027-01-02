/**
 * verify.mjs — XII-PHY-ACT-A3, assembling a household circuit.
 *
 * The parts' physics is the kit's (shared/circuit/verify.mjs, section 15). Here the bench is held to what the sheet says — three lamps in parallel each at the full supply, each with its own
 * switch in the live line, a suitable fuse in the live line, the current in the main line the sum of the three, P = VI — through the readings a careful student takes from two moving-iron
 * needles; and then every way a circuit that "works" can be wrong is built on purpose and shown to be what the sheet says: switches in the neutral, a fuse in the neutral, no fuse, a fuse too
 * small or too big, lamps in series, a metal case with a fault and no earth lead, a meter in the wrong place.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import * as R from './robot.mjs';
import { CFG, DEFS, FUSE, HEATER, MAINS, topology, vmPlace, inspect, truthOf, potential, analyse, fuseBand, mainsTrue, EMPTY_ANALYSIS } from './engine/house.js';
import { STANDARD_FUSES, COLD } from '../../../../shared/circuit/household.js';
import { machine } from './engine/useHousehold.js';

const ok = [];
const { get } = R;
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const rel = (got, want, tol, label) => near(got / want, 1, tol, label);
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const Vs = () => mainsTrue(get()).V;
const hand = (post) => { get().setProbe(post); get().touch(); return get().tests.at(-1); };
const neon = (post) => { get().setProbe(post); get().neon(); return get().tests.at(-1); };
const L = (id) => get().p[id];
const volts = (post) => potential(get().sol, post);
const keys = (rep) => rep.findings.map((f) => f.key);
const fuseIdx = (A) => STANDARD_FUSES.indexOf(A);
const heaterIdx = (W) => HEATER.watts.indexOf(W);
const pct = (x) => `${(x * 100).toFixed(1)} %`;
const fresh = () => { R.fresh(); };

/* ── 1. The circuit of the sheet, read as an electrician reads it ──────────────────────────────── */
{
  fresh(); R.build(); const t = topology(get().leads);
  assert.equal(get().leads.length, 13, 'the sheet’s circuit is thirteen leads');
  assert.equal(t.arr, 'parallel'); assert.equal(t.scheme, 'each'); assert.equal(t.swSide, 'live'); assert.equal(t.fuse.side, 'live'); assert.equal(t.fuse.covers, true); assert.equal(t.am.at, 'main line'); assert.equal(t.short, false);
  assert.deepEqual(t.lamps.map((l) => l.state), ['supply', 'supply', 'supply']);
  assert.deepEqual(t.switches.map((s) => s.cuts), [['l1'], ['l2'], ['l3']], 'each switch cuts its own lamp and no other');
  R.only(1, 2, 3); R.settle(3); const rep = inspect(get()); assert.equal(rep.verdict, 'safe', `a right circuit is safe: ${keys(rep)}`); assert.ok(keys(rep).includes('fuse-live') && keys(rep).includes('fuse-size'));
  assert.equal(machine.state, 'live'); assert.equal(get().incidents.length, 0);
  assert.equal(get().leads.length, 13);
  ok.push('the circuit of the sheet — fuse in the live line, three lamps in parallel each behind a switch in the live line, neutral return — is read as that, with a verdict of safe');
}

/* ── 2. Each lamp alone: the full supply across it, P = V I, R = V / I ─────────────────────────── */
{
  fresh(); const a = R.careful(); const rows = get().rows;
  assert.equal(rows.length, 5); assert.ok(rows.every((r) => r.ok), 'a careful student has no reading against a stop'); assert.equal(a.lamps.length, 3, `one entry for each lamp alone: ${a.lamps.map((l) => l.lamp)}`);
  for (const l of a.lamps) {
    const row = rows.find((r) => r.lit === String(l.lamp)); const tr = row.truth.lamps[l.lamp - 1];
    rel(l.V, Vs(), 0.02, `lamp ${l.lamp}: the supply is across it`); rel(l.I, tr.I, 0.03, `lamp ${l.lamp}: the ammeter reads its current`); rel(l.P, tr.P, 0.035, `lamp ${l.lamp}: P = V I`); rel(l.R, tr.Rf, 0.035, `lamp ${l.lamp}: R = V / I is its hot resistance`);
    rel(l.P, 60 * (l.V / 220) ** 1.54, 0.05, 'and the 60 W bulb at this voltage gives that much, as a tungsten filament does (I ∝ V^0.6)');
  }
  const Vlamps = a.lamps.map((l) => l.V); assert.ok(Math.max(...Vlamps) - Math.min(...Vlamps) < 0.02 * Vs(), 'parallel lamps have the same voltage');
  assert.ok(a.flags.length === 0, `nothing to remark in a careful notebook: ${a.flags}`);
  ok.push(`each lamp alone: ${a.lamps[0].V.toFixed(0)} V across it (the supply, ${Vs().toFixed(1)} V), ${a.lamps[0].I.toFixed(3)} A, P = ${a.lamps[0].P.toFixed(1)} W, R = ${a.lamps[0].R.toFixed(0)} Ω — within 3 % of what the filament really had`);
}

/* ── 3. The current in the main line is the sum of the branch currents ─────────────────────────── */
{
  const a = get().analysis; const t = a.totals;
  assert.equal(t.length, 2, 'two lamps and three'); for (const x of t) assert.ok(Math.abs(x.diff) < 0.04, `the lamps alone add to what the main line carries (${pct(x.diff)})`);
  const [series] = a.plot; assert.equal(series.points.length, 5); const [, [xm, ym]] = series.line; rel(ym / xm, 1 / Vs(), 0.05, 'and the line of I against the watts lit has the slope 1 / V');
  ok.push(`all three lit, ${t[1].I.toFixed(3)} A in the main line against ${t[1].expect.toFixed(3)} A added from the lamps alone (${pct(t[1].diff)}): the currents of parallel branches add`);
}

/* ── 4. Lamps in series: a third of the voltage each, and more than a ninth of the power ───────── */
{
  fresh(); R.wire([['mains.L', 'am.+'], ['am.-', 'fu.1'], ['fu.2', 's1.1'], ['s1.2', 'l1.1'], ['l1.2', 'l2.1'], ['l2.2', 'l3.1'], ['l3.2', 'mains.N']]);
  get().setSwitch('s1', true); R.settle(3); const t = topology(get().leads);
  assert.equal(t.arr, 'series'); for (const id of ['l1', 'l2', 'l3']) { rel(L(id).V, Vs() / 3, 0.02, `${id}: a third of the supply`); assert.ok(L(id).P > 0.14 * 60 && L(id).P < 0.2 * 60, `${id}: ${L(id).P.toFixed(1)} W is between a seventh and a fifth of 60, not the ninth a fixed resistance would give`); assert.ok(L(id).light < 0.06, 'and it glows a dull orange'); }
  rel(get().sol.src, 0.141, 0.03, 'the series current is about half what one lamp alone would take');
  const rep = inspect(get()); assert.equal(rep.verdict, 'works, with faults'); assert.ok(keys(rep).includes('series'), 'the inspector says they are in series');
  R.vmLamp(2); R.take(); assert.equal(get().rows.at(-1).arr, 'series'); assert.ok(get().analysis.series.rows.length === 1); near(get().analysis.series.rows[0].V, L('l2').V, 4, 'the notebook has the lamp’s own voltage');
  ok.push(`three 60 W lamps in series: ${L('l1').V.toFixed(0)} V each of ${Vs().toFixed(0)} V, ${L('l1').P.toFixed(1)} W each (${pct(L('l1').P / 60)} of its rating, not 11 %, as the cooler filament has the lower resistance)`);
}

/* ── 5. Unequal lamps in series: the lower wattage glows brighter ──────────────────────────────── */
{
  R.bulbs([0, 2, 1]); R.settle(3);
  assert.ok(L('l1').V > 3 * L('l2').V, `40 W takes most of the voltage beside 100 W (${L('l1').V.toFixed(0)} against ${L('l2').V.toFixed(0)} V)`); assert.ok(L('l1').light > 20 * L('l2').light, 'and is the bright one');
  assert.ok(L('l1').P > L('l3').P && L('l3').P > L('l2').P, 'power in the order 40 > 60 > 100');
  ok.push(`40 W, 100 W and 60 W in series: ${L('l1').V.toFixed(0)}, ${L('l2').V.toFixed(0)} and ${L('l3').V.toFixed(0)} V — the 40 W bulb, with the highest resistance, is the brightest`);
}

/* ── 6. A switch in the neutral: the lamp goes out and its holder stays live ───────────────────── */
{
  fresh(); R.build({ sw: 'neutral' }); R.only(1, 2, 3); R.settle(3); const lit = [L('l1').P, L('l2').P];
  R.only(); R.settle(2); const t = topology(get().leads);
  assert.equal(t.swSide, 'neutral'); assert.ok(L('l1').P < 0.01, 'off: the lamp is dark, as it should look');
  rel(volts('l1.1'), Vs(), 0.01, 'but its holder stands at the supply'); rel(volts('l1.2'), Vs(), 0.01, 'at both terminals, through the cold filament');
  assert.equal(neon('l1.1').glow, true, 'the tester lights'); const h = hand('l1.2'); assert.ok(h.mA > 100, `a hand in the holder: ${h.mA.toFixed(0)} mA`); assert.equal(get().message.tone, 'bad'); assert.ok(get().incidents.some((i) => i.key === 'shock'));
  const rep = inspect(get()); assert.equal(rep.verdict, 'unsafe'); assert.deepEqual(keys(rep).filter((k) => k.startsWith('sw-neutral')), ['sw-neutral-s1', 'sw-neutral-s2', 'sw-neutral-s3']);
  fresh(); R.build(); R.only(1, 2, 3); R.settle(3); rel(L('l1').P, lit[0], 0.01, 'switched on, the two circuits light the lamps alike'); R.only(); R.settle(2);
  assert.ok(volts('l1.1') < 1 && volts('l1.2') < 1, `switch in the live line: holder at ${volts('l1.1').toFixed(2)} V`); assert.equal(neon('l1.1').glow, false); assert.ok(hand('l1.1').mA < 1, 'and safe to touch');
  ok.push(`switches in the neutral: the lamps light and go out like any other circuit, but a holder that is switched off stands at ${Vs().toFixed(0)} V (tester glows, ${h.mA.toFixed(0)} mA through a hand); with the switches in the live line it stands at 0 V`);
}

/* ── 7. The fuse in the neutral: it blows, and the bench stays live ───────────────────────────── */
{
  fresh(); R.build({ fuse: 'neutral' }); assert.equal(topology(get().leads).fuse.side, 'neutral'); R.bigRanges();
  const rep0 = inspect(get()); assert.equal(rep0.verdict, 'unsafe'); assert.ok(keys(rep0).includes('fuse-neutral'));
  get().connect('bl.6', 'bn.5'); R.settle(1);                                         // a wire across the bars: a short circuit
  assert.equal(L('fu').blown, true, 'the fuse blows'); assert.equal(L('mains').blown, false, 'before the breaker trips'); assert.equal(machine.state, 'tripped'); rel(volts('bl.1'), Vs(), 0.01, 'but the live bar is as live as before'); assert.equal(neon('bl.1').glow, true);
  fresh(); R.build(); R.bigRanges(); get().connect('bl.6', 'bn.5'); R.settle(1); assert.equal(L('fu').blown, true); assert.ok(volts('bl.1') < 1, 'fuse in the live line: blown, the bar is dead'); assert.equal(neon('bl.1').glow, false);
  ok.push('a short circuit blows the 3 A fuse wherever it is; in the live line the bar goes dead, in the neutral it stays at the full supply (the tester shows it)');
}

/* ── 8. No fuse at all: the breaker at the board has to act; replacing what failed ─────────────── */
{
  fresh(); R.build({ fuse: 'none' }); R.bigRanges(); get().connect('bl.6', 'bn.5'); R.settle(0.2);
  assert.equal(L('mains').blown, true); assert.equal(L('mains').why, 'short'); assert.ok(get().incidents.some((i) => i.key === 'mcb-short')); assert.ok(keys(inspect(get())).includes('no-fuse'));
  get().disconnect(get().leads.at(-1).id); get().replace(); assert.equal(machine.state, 'dead', 'the breaker reset, nothing flows yet'); assert.equal(L('mains').blown, false); R.only(1); R.settle(1); assert.equal(machine.state, 'live');
  get().connect('bl.6', 'bn.5'); R.settle(0.2); assert.equal(L('mains').why, 'short', 'the same short trips it again');
  fresh(); R.build(); R.bigRanges(); get().connect('bl.6', 'bn.5'); R.settle(0.2); assert.equal(L('fu').blown, true); assert.equal(L('mains').blown, false); get().replace(); R.settle(0.2); assert.equal(L('fu').blown, true, 'a new fuse blows on the same short'); assert.equal(machine.state, 'tripped');
  get().disconnect(get().leads.at(-1).id); get().setFuse(fuseIdx(3)); assert.equal(L('fu').blown, false, 'choosing a cartridge puts in a new one'); R.only(1, 2, 3); R.settle(1); assert.equal(machine.state, 'live');
  ok.push('a short circuit with no fuse trips the breaker at the board (within a tenth of a second); with one the fuse goes first; what failed is replaced and fails again until the fault is taken away');
}

/* ── 9. The rating of the fuse ─────────────────────────────────────────────────────────────────── */
{
  const band = fuseBand(0.82); assert.ok(band.fit.includes(3) && band.fit.includes(2) && !band.fit.includes(5), `the sheet’s 3 A is in the band for 0.82 A: ${band.fit}`);
  fresh(); R.build(); get().setFuse(fuseIdx(3)); R.only(1, 2, 3); R.settle(60); assert.equal(L('fu').blown, false); assert.ok(L('fu').T < 0.05, 'a 3 A fuse carrying 0.8 A stays cool'); assert.equal(inspect(get()).verdict, 'safe');
  fresh(); R.build(); R.bulbs(2); get().setFuse(fuseIdx(1)); R.bigRanges(); R.only(1, 2, 3); R.settle(1); assert.equal(L('fu').blown, true, 'a 1 A fuse does not survive the surge of three 100 W lamps switched on together');
  for (const A of [2, 3]) { fresh(); R.build(); R.bulbs(2); get().setFuse(fuseIdx(A)); R.bigRanges(); R.only(1, 2, 3); R.settle(3); assert.equal(L('fu').blown, false, `a ${A} A fuse takes the surge of three 100 W lamps`); }
  const why = (A) => { fresh(); R.build(); get().setFuse(fuseIdx(A)); R.only(1, 2, 3); R.settle(1); return keys(inspect(get())); };
  assert.ok(why(5).includes('fuse-big'), 'a 5 A fuse for 0.8 A of lamps is warned'); for (const A of [10, 13, 15]) assert.ok(why(A).includes('fuse-large'), `a ${A} A fuse is more than the flex can take`);
  fresh(); R.build(); R.bulbs(2); get().setFuse(fuseIdx(1)); assert.ok(keys(inspect(get())).includes('fuse-small'), 'and 1 A is too small for three 100 W');
  ok.push('a 3 A fuse carries the 0.8 A of three 60 W lamps for ever; 1 A blows on the switch-on surge of three 100 W lamps that 2 A and 3 A ride through; 5 A is more than the lamps want and 10, 13 and 15 A more than the flex can carry');
}

/* ── 10. The flex: too big a fuse protects nothing ─────────────────────────────────────────────── */
{
  const load = (A, W, lamps = false) => { fresh(); R.build({ heater: true, earth: true }); R.bigRanges(); get().setFuse(fuseIdx(A)); get().setHeaterW(heaterIdx(W)); get().setHeaterOn(true); if (lamps) R.only(1, 2, 3); get().setHeaterOn(true); R.settle(20); return { fu: L('fu').blown, mains: L('mains').blown, why: L('mains').why }; };
  const a = load(3, 2000); assert.equal(a.fu, true); assert.equal(a.mains, false, '9 A through a 3 A fuse: the fuse goes and the flex is unharmed');
  for (const A of [13, 15]) { const b = load(A, 2000); assert.equal(b.fu, false, `a ${A} A fuse does not mind 9 A`); assert.equal(b.why, 'flex', 'and the 5 A flex cooks'); assert.ok(get().incidents.some((i) => i.key === 'flex')); }
  const c = load(10, 1000); assert.equal(c.fu, false); assert.equal(c.mains, false, '4.4 A is inside the flex’s rating');
  const d = load(15, 2000, true); assert.equal(d.why, 'flex'); assert.ok(keys(inspect(get())).includes('flex'), 'the inspector says the flex cannot take it');
  ok.push('2 kW (9 A) on a 3 A fuse: the fuse blows; on 13 A or 15 A: it does not, and the 5 A flex overheats in seconds; 1 kW (4.4 A) on 10 A is within the flex');
}

/* ── 11. The surge at switch-on ───────────────────────────────────────────────────────────────── */
{
  fresh(); R.build(); R.bigRanges(); R.only(); R.settle(1); get().setSwitch('s1', true);
  const first = get().sol.src; R.settle(0.5); const steady = get().sol.src;
  assert.ok(first / steady > 8 && first / steady < COLD + 0.5, `a cold filament takes ${(first / steady).toFixed(1)} times the current for a moment`);
  near(steady, 0.277, 0.012, 'and settles to its working current'); R.settle(1); rel(get().sol.src, steady, 0.005, 'and stays there');
  ok.push(`switching on a cold lamp: ${first.toFixed(2)} A at the first instant against ${steady.toFixed(3)} A in half a second (×${(first / steady).toFixed(1)}), the reason a fuse is not chosen close to the working current`);
}

/* ── 12. The metal case: a defect inside, with and without an earth lead ─────────────────────── */
{
  const run = (earth, fault) => { fresh(); R.build({ heater: true, earth }); R.bigRanges(); get().setFuse(fuseIdx(5)); R.only(1, 2, 3); get().setHeaterOn(true); R.settle(1); get().setDefect(fault); R.settle(3); return { casing: volts('ht.m'), fu: L('fu').blown, P: L('l1').P, rep: inspect(get()) }; };
  const sound = run(false, 0); assert.ok(sound.casing < 1); assert.ok(keys(sound.rep).includes('no-earth'), 'even sound, an unearthed case is reported'); assert.equal(sound.rep.verdict, 'unsafe');
  const touching = run(false, 2); rel(touching.casing, Vs(), 0.02, 'a live wire on an unearthed case: the case is at the supply'); assert.equal(touching.fu, false, 'the fuse has no reason to blow'); assert.ok(touching.P > 50, 'and the lamps go on as before: a circuit that works'); assert.equal(neon('ht.m').glow, true); const h = hand('ht.m'); assert.ok(h.mA > 100, `${h.mA.toFixed(0)} mA through whoever touches it`); assert.ok(keys(touching.rep).includes('case-hot'));
  const worn = run(false, 1); rel(worn.casing, Vs(), 0.02, 'a worn insulation, unearthed, brings the case up too'); const hw = hand('ht.m'); rel(hw.mA, (Vs() / (3000 + 1500)) * 1000, 0.03, 'limited by the leak itself');
  const earthedT = run(true, 2); assert.equal(earthedT.fu, true, 'earthed, the same fault drives the current to earth and the fuse blows'); assert.ok(earthedT.casing < 1, 'and the case is dead'); assert.equal(neon('ht.m').glow, false); assert.equal(machine.state, 'tripped'); assert.ok(earthedT.P < 1, 'the lamps go out with it');
  const earthedW = run(true, 1); assert.equal(earthedW.fu, false, '73 mA does not trouble a fuse'); assert.ok(earthedW.casing < 1, `but the earth lead holds the case at ${earthedW.casing.toFixed(2)} V`); assert.ok(hand('ht.m').mA < 1, 'and a hand feels nothing');
  fresh(); R.build({ heater: true, earth: false }); R.bigRanges(); get().setDefect(2); get().setDefectEnd(2); get().setHeaterOn(true); R.settle(2); assert.ok(volts('ht.m') < 2, 'the same defect at the neutral end of the element is harmless until the leads are swapped');
  ok.push(`a live wire on the heater’s case with no earth lead: ${touching.casing.toFixed(0)} V on the case, ${h.mA.toFixed(0)} mA through a hand, fuse intact and lamps lit; with the earth lead the fuse blows at once and the case is dead; a worn insulation (${hw.mA.toFixed(0)} mA unearthed) is held to ${earthedW.casing.toFixed(2)} V by the earth lead`);
}

/* ── 13. A meter in the wrong place ───────────────────────────────────────────────────────────── */
{
  fresh(); R.build({ am: 'none', lamps: [1] }); get().connect('bl.1', 'vm.+'); get().connect('vm.-', 'l1.1'); get().setSwitch('s1', true); R.settle(3);
  // the voltmeter is in series: wire the live bar to the lamp through it instead of through the switch
  fresh(); R.wire([['mains.L', 'fu.1'], ['fu.2', 'vm.+'], ['vm.-', 'l1.1'], ['l1.2', 'mains.N']]); R.settle(3);
  assert.ok(L('l1').P < 0.01, 'a voltmeter in series passes a few milliamperes: the lamp stays dark'); rel(truthOf(get()).V, Vs(), 0.01, 'and reads nearly the whole supply');
  fresh(); R.build({ am: 'none' }); get().connect('am.+', 'l1.1'); get().connect('am.-', 'l1.2'); get().setSwitch('s1', true); R.settle(0.2);
  assert.equal(L('fu').blown, true, 'an ammeter across a lamp is a short circuit: the fuse goes'); assert.ok(get().incidents.some((i) => i.key === 'bent-am'), 'and its needle is slammed');
  fresh(); R.build(); get().setSwitch('s1', true); R.settle(1); R.vmAcross('s1.1', 's1.2'); R.settle(1); assert.ok(truthOf(get()).V < 1, 'across a closed switch there is nothing'); get().setSwitch('s1', false); R.settle(1); rel(truthOf(get()).V, Vs(), 0.01, 'across an open one, the whole supply');
  assert.equal(vmPlace(get().leads), 'switch 1');
  ok.push('a voltmeter in series leaves the lamp dark and reads the supply; an ammeter across a lamp is a short circuit (the fuse blows and the needle bends); across a switch the voltmeter reads the supply when it is open and nothing when it is shut');
}

/* ── 14. The notebook and what is said about it ─────────────────────────────────────────────────── */
{
  fresh(); R.build({ sw: 'neutral' }); R.only(1); R.vmLamp(1); R.take({ eye: 'left' });
  let a = get().analysis; const flags = () => a.flags.join(' | '); assert.ok(/zero error/.test(flags()), 'no zeros noted'); assert.ok(/parallax/.test(flags()), 'eye to one side'); assert.ok(/switches were in the neutral line/.test(flags()), 'switches in the neutral');
  const row = get().rows[0]; assert.equal(row.swSide, 'neutral'); assert.equal(row.fuseAt, 'live'); assert.equal(row.vAt, 'lamp 1'); assert.equal(row.aAt, 'main line'); assert.equal(row.earth, 'no heater'); assert.equal(row.fuse, '3 A, in the live');
  get().dropRow(); assert.equal(get().rows.length, 0); assert.deepEqual(get().analysis, EMPTY_ANALYSIS);
  fresh(); R.build({ am: 'none', lamps: [1] }); get().connect('am.+', 'l1.2'); a = get().analysis;
  fresh(); R.build(); R.only(1); R.vmAcross('mains.L', 'mains.N'); R.settle(1); R.take(); assert.equal(get().rows.at(-1).vAt, 'the supply (live to neutral)'); rel(get().analysis.supply.V, Vs(), 0.03, 'the supply, read directly');
  get().setAmRange(0); R.only(1, 2, 3); R.settle(3); get().readMeters(); assert.equal(get().rows.at(-1).ok, false, '0.85 A on the 0.5 A range is against the stop'); assert.ok(/left out/.test(get().analysis.flags.join(' ')));
  assert.ok(analyse({ rows: [], zeroRows: [] }).n === 0);
  ok.push('the notebook carries what was wired with each reading and says what is wrong with it — no zeros, eye to one side, switches in the neutral, a needle against its stop — and never what the value should have been');
}

/* ── 15. The truth only on asking; the same seed the same bench; a fresh bench ─────────────────── */
{
  fresh(); assert.equal(get().revealed, false); get().reveal(); assert.equal(get().revealed, false, 'nothing to compare before a reading'); assert.equal(get().message.key, 'nothing-yet');
  R.build(); R.only(1); R.vmLamp(1); R.take(); get().reveal(); assert.equal(get().revealed, true); const t = get().truth(); near(t.mains.V, 220, 6, 'a supply within a few volts of 220'); near(t.mains.f, 50, 0.35, 'and a frequency near 50 Hz'); assert.ok(Math.abs(t.mains.V - 220) > 0.01 && Math.abs(t.mains.f - 50) > 0.001, 'but not exactly');
  const one = [get().rows[0].V, get().rows[0].I]; fresh(); R.build(); R.only(1); R.vmLamp(1); R.take(); assert.deepEqual([get().rows[0].V, get().rows[0].I], one, 'the same bench gives the same reading');
  get().reset(); assert.equal(get().leads.length, 0); assert.equal(get().rows.length, 1, 'a fresh bench keeps the notebook'); get().clearNotebook(); assert.equal(get().rows.length, 0);
  assert.equal(inspect(get()).verdict, 'nothing'); get().inspect(); assert.equal(get().message.key, 'nothing-built'); assert.equal(get().inspection, null);
  assert.equal(DEFS.length, 13); assert.equal(CFG.code, 'XII-PHY-ACT-A3'); assert.equal(MAINS.flex, 5); assert.equal(FUSE.ratings.length, 7);
  ok.push('the true values are shown only after a reading and an asking; the same bench gives the same reading; a fresh bench keeps the notebook');
}

console.log(ok.map((l, i) => `✓ ${i + 1}. ${l}`).join('\n'));
console.log(`\n${CFG.code}: ${ok.length} checks passed.`);
