/** XII-PHY-ACT-B6 — the image-formation bench, on the store. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { ITEMS, amplitude, flick } from './engine/bench.js';
import { useLab } from './engine/useImage.js';
import { SAY, focus, take, virtual } from './robot.mjs';

const v = verifier('XII-PHY-ACT-B6');
const get = () => useLab.getState();
const fresh = () => { get().reset(); get().clearNotebook(); };

/* A fresh bench: the candle is out, the room lit, the heights off. */
fresh();
v.check(get().candle === 'out' && get().air === 'still' && get().room === 'lit', 'a fresh bench: candle out, air still, room lit');
v.check(get().record() === null && get().message.key === 'unlit', 'nothing can be recorded with the candle out');
get().light(); v.check(get().candle === 'lit', 'the candle lights'); get().light(); v.check(get().candle === 'lit', 'and lighting it again does nothing');
get().snuff(); v.check(get().candle === 'out', 'and snuffs'); get().light();
const h = get().hidden; v.check(Math.abs(h.ly) >= 0.5 && Math.abs(h.sy) >= 0.4, `lens ${h.ly.toFixed(2)} and card ${h.sy.toFixed(2)} cm off the flame’s height to begin with`);
const L0 = get().sees().V; v.check(L0.off !== 0, 'the picture is not centred on the card at first');
get().setLensH(-h.ly); get().setScreenH(-h.sy); v.close(Math.abs(get().sees().V.off) < 0.2 ? 1 : 0, 1, 0, 'levelling the lens and the card puts the picture on the middle of the card');

/* The blank card. */
get().setU(10); get().setV(30); get().setMeasure('u'); get().readIt();
get().setClaim('kind', 'real'); get().setClaim('orient', 'inverted'); get().setClaim('size', 'enlarged');
v.check(get().record() === null && get().message.key === 'blank' && /virtual/.test(get().message.detail), 'inside the focus the card stays blank; the notebook refuses a reading of nothing and says why');
get().setU(+(14.7 - get().hidden.du).toFixed(2)); v.check(get().sees().V.img.real === null && get().sees().V.img.virtual === null, 'at about f there is no image at all');

/* Focus: the card can be slid to a sharp picture and the sharpest place is near the true image. */
get().setU(45); const vbest = get().sees().V.img.real.v; const vs = focus(get(), null);
v.close(vs + get().hidden.dv, vbest, 0.7, `the middle of the sharp stretch is ${vs.toFixed(2)} on the scale and the true image is at ${vbest.toFixed(2)} (index error ${get().hidden.dv.toFixed(2)})`);
get().setV(vs + 3); v.check(get().sees().V.sigma > 2.5 * get().sees().V.sharp, 'three centimetres off, the picture is clearly blurred');
get().setV(vs); v.check(get().sees().V.sigma < 0.08, 'at the best place it is sharp');
get().setRoom('lit'); v.check(get().room === 'lit', 'the room can be lit again');

/* Careful work, region by region, lens and mirror. */
const mark = ITEMS.lens.f15.mark;
let row = take(get, { u: 3.0 * mark, claim: SAY.beyond });
v.check(row && row.truth.region === 'beyond' && !row.truth.wrong.length, `beyond 2F: real, inverted, diminished (m = ${row?.m})`);
v.close(row.m, row.v / row.u, 0.06 * (row.v / row.u), `and measured m = ${row.m} agrees with v/u = ${(row.v / row.u).toFixed(3)}`);
v.close(row.f, 14.7, 0.9, `f from u and v = ${row.f} against the true 14.7`);
row = take(get, { u: 2 * mark, claim: SAY.twoF }); v.check(row.truth.region === 'twoF' && !row.truth.wrong.length, `at 2F: same size (m = ${row.m})`); v.close(row.m, 1, 0.18, 'and m is 1 to 15 %');
row = take(get, { u: 1.5 * mark, claim: SAY.between }); v.check(row.truth.region === 'between' && !row.truth.wrong.length, `between F and 2F: enlarged (m = ${row.m})`);
row = take(get, { u: 2.5 * mark, claim: SAY.beyond }); v.check(!row.truth.wrong.length, 'another beyond 2F');
row = virtual(get, { u: 0.6 * mark, claim: SAY.inside }); v.check(row && row.virtual && row.v === null && !row.truth.wrong.length, 'inside F: a virtual image is noted with no v');
let a = get().analysis;
v.check(a.real === 4 && a.virtual === 1 && !a.flags.length, `a careful run: four real, one virtual, no faults (${a.flags.join(' | ')})`);
v.close(a.f, 14.7, 0.7, `f = ${a.f.toFixed(2)} cm (true 14.7, marked 15)`);
v.close(a.fm, 14.7, 1.1, `f from the magnification and u alone: ${a.fm.toFixed(2)} cm`);
v.check(a.series.length === 2 && a.series[0].points.length === 4, 'the graph has the four points and the curve through them');
v.close(a.fx, 14.7, 1.5, `the crossing v = u gives f = ${a.fx.toFixed(2)} cm`);

/* The ways it goes wrong. */
fresh(); take(get, { u: 45, claim: SAY.beyond, room: 'lit' }); v.check(get().rows[0].truth.lit && get().analysis.flags.some((f) => /room lit/.test(f)), 'a lit room is named');
fresh(); take(get, { u: 45, claim: SAY.beyond, air: 'draught' }); v.check(get().analysis.flags.some((f) => /draught/.test(f)), 'a draught is named');
fresh(); take(get, { u: 45, claim: SAY.beyond, from: 'edge' }); const re = get().rows[0]; v.check(get().analysis.flags.some((f) => /edge of a holder/.test(f)) && re.u > 45.5, `measuring from the holders’ edge lengthens u to ${re.u} and is named`);
fresh(); take(get, { u: 45, claim: { kind: 'real', orient: 'erect', size: 'diminished' } }); v.check(get().analysis.flags.some((f) => /erect or inverted/.test(f)), 'calling a real image erect is named');
fresh(); take(get, { u: 30, claim: { kind: 'real', orient: 'inverted', size: 'enlarged' } }); v.check(Math.abs(get().rows[0].truth.m) < 0.97 && get().rows[0].truth.wrong.includes('size'), `at 2F the picture is ${Math.abs(get().rows[0].truth.m).toFixed(2)} of the flame: calling it enlarged is named`);
fresh(); take(get, { u: 30, claim: SAY.twoF }); v.check(get().rows[0].truth.wrong.length === 0, 'and “the same size” is right');
fresh(); take(get, { u: 22, claim: SAY.between });
get().setV(get().sees().V.v - get().hidden.dv + 4); get().setMeasure('v'); get().readIt(); get().setMeasure('hi'); get().readBoth(); for (const k of ['kind', 'orient', 'size']) get().setClaim(k, SAY.between[k]); get().setMeasure('u'); get().readIt();
const rr = get().record(); v.check(rr !== null && rr.truth.unsharp && get().analysis.flags.some((f) => /before they were sharp/.test(f)), 'a picture measured out of focus is named');

/* Mirror. */
fresh(); get().setElement('mirror'); v.check(get().item === 'm12', 'choosing the mirror puts the 12 cm mirror on the shelf');
const mm = ITEMS.mirror.m12.mark;
row = take(get, { u: 2.6 * mm, claim: SAY.beyond }); v.check(row && !row.truth.wrong.length && Math.abs(row.f - 11.8) < 0.9, `mirror beyond 2F: f = ${row.f} (true 11.8), picture on the flame’s side`);
row = take(get, { u: 1.5 * mm, claim: SAY.between }); v.check(row && !row.truth.wrong.length, 'mirror between F and 2F');
row = virtual(get, { element: 'mirror', u: 0.6 * mm, claim: SAY.inside }); v.check(row && row.virtual && !row.truth.wrong.length, 'the concave mirror’s image inside F is virtual, erect and enlarged');
v.check(get().analysis.flags.some((f) => /No reading at 2F/.test(f)), 'a run with no reading at 2F is told so');

/* Coverage and counts. */
fresh(); take(get, { u: 45, claim: SAY.beyond }); take(get, { u: 52, claim: SAY.beyond });
a = get().analysis; v.check(a.flags.some((f) => /Only 2 real/.test(f)) && a.flags.some((f) => /between F and 2F|at 2F/.test(f)) && a.flags.some((f) => /inside the focus/.test(f)), 'too few, one region only, and nothing inside F, are all named');

/* Flame: the flicker is small in still air and large in a draught. */
let mx1 = 0; let mx2 = 0; for (let t = 0; t < 4; t += 0.01) { mx1 = Math.max(mx1, Math.abs(flick(t, amplitude('still')))); mx2 = Math.max(mx2, Math.abs(flick(t, amplitude('draught')))); }
v.check(mx1 < 0.03 && mx2 > 0.08 && mx2 < 0.14, `the flame flickers ${(mx1 * 100).toFixed(1)} % in still air and ${(mx2 * 100).toFixed(1)} % in a draught`);
v.done();
