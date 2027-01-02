/**
 * Scenario probe for XII-PHY-A06: a student at the sonometer on the mains, through the real interface in a real GL context. A brass wire and a horseshoe magnet through the transformer; the load
 * goes up with the slider and the pulley is tapped; the bridge is brought to the place with the slider and the half-millimetre buttons until the rider is thrown; the bridge edges are read from
 * the PICTURES of them; the length and the load are written with the button; the table, the results, the graph and the verdicts must agree with what was done. Then steel and the electromagnet
 * (twice the mains; the divisor must follow), the electromagnet under brass (nothing), the wire on the 230 V mains (it burns), and the truth kept back until asked.
 */
import * as S from '../../../../shared/sonometer/physics.js';

const PX = 10;
async function seeEdge(kit, side) {
  return kit.page.evaluate(({ side: sd, px }) => {
    const svg = document.querySelector(`[data-probe="edge-${sd}"]`); if (!svg) return NaN;
    const hair = Number(svg.getAttribute('data-hair-x'));
    const ticks = [...svg.querySelectorAll('line[data-mm]')].map((l) => ({ mm: Number(l.getAttribute('data-mm')), x: Number(l.getAttribute('x1')) }));
    const near = ticks.reduce((a, b) => (Math.abs(b.x - hair) < Math.abs(a.x - hair) ? b : a));
    return (near.mm + (hair - near.x) / px) / 10;
  }, { side, px: PX });
}
const plotLabel = (kit, label) => kit.page.evaluate((l) => { const el = document.querySelector(`svg[data-probe="plot"][aria-label^="${l}"]`); return el ? el.textContent : null; }, label);
const num = (t, re) => Number(String(t ?? '').match(re)?.[1]);
const flags = (kit) => kit.page.evaluate(() => [...document.querySelectorAll('[data-flag]')].map((e) => e.getAttribute('data-flag')));
const advance = (kit, sec) => kit.eval((s, a) => s.advance(a[0]), sec);
const state = (kit) => kit.eval((s) => ({ rider: s.riderState, drive: s.driveState, span: s.span * 100, rows: s.rows.length, nW: s.nW, wire: s.wireState, supply: s.supply }));
/** Where the wire resonates now, on the scale, cm: from what the bench really is, for the probe to aim at. */
async function resonance(kit, mult = 1) {
  const t = await kit.eval((s) => { const ph = s.truth(); return { P: ph.P, T: ph.T, mu: ph.mu, edges: s.hidden.edgeL + s.hidden.edgeR, hz: (s.driver === 'electromagnet' ? 2 : 1) * (s.hidden.mainsMean + s.mains.dev) }; });
  return (S.resonantL(t.P, mult, t.hz, t.T, t.mu) - t.edges) * 100;
}
/** From one side with the buttons, a half millimetre at a time, until the rider is off; the span (cm) where it went. */
async function findFrom(kit, dir) {
  const l0 = await resonance(kit);
  await kit.slider('span', Math.round((l0 - dir * 0.9) * 20) / 20); await advance(kit, 2); await kit.action('new-rider');
  for (let i = 0; i < 90; i += 1) {
    await advance(kit, 0.3); const s = await state(kit); if (s.rider === 'thrown') return s.span;
    await kit.action(dir > 0 ? 'bp05' : 'bm05');
  }
  return NaN;
}
/** One load, read from both sides and recorded, all through the controls. */
async function takeLoad(kit, nW) {
  await kit.slider('load', nW); await kit.action('tap');
  const lo = await findFrom(kit, +1); const hi = await findFrom(kit, -1); const l0 = await resonance(kit);
  await kit.slider('span', Math.round(((lo + hi) / 2) * 20) / 20);
  const le = await seeEdge(kit, 'left'); const ri = await seeEdge(kit, 'right'); await kit.action('record'); const row = await kit.eval((s) => s.rows.at(-1).lcm);
  return { lo, hi, l0, row, pic: ri - le };
}

export default async function scenario(kit) {
  await kit.option('speed', '0');
  await kit.page.setViewportSize({ width: 1600, height: 900 }); await kit.frames(4);
  kit.check((await kit.status()) === 'idle', 'a sonometer with the supply off says to connect and switch on');
  kit.check(/horseshoe magnet at 50 %/.test((await kit.text('r-driver')) ?? ''), `the driver reads: ${await kit.text('r-driver')}`);
  await kit.option('count', 'both'); await kit.action('oil'); await kit.action('on');
  kit.check((await state(kit)).supply === 'on' && (await kit.status()) === 'driving', 'switched on through the transformer: the wire is being driven');

  /* ── Brass and the horseshoe magnet: four loads from both sides ─────────────────────────────── */
  for (const nW of [0, 1, 2, 3]) {
    const r = await takeLoad(kit, nW);
    kit.check(Number.isFinite(r.lo) && Number.isFinite(r.hi) && r.lo < r.l0 + 0.05 && r.hi > r.l0 - 0.05, `${(0.25 + nW * 0.25).toFixed(2)} kg: the rider goes at ${r.lo.toFixed(2)} cm from below and ${r.hi.toFixed(2)} from above; the wire resonates at ${r.l0.toFixed(2)}`);
    kit.check(Math.abs(r.row - r.pic) < 0.12, `${(0.25 + nW * 0.25).toFixed(2)} kg: the length written, ${r.row.toFixed(2)} cm, is what the two lenses show (${r.pic.toFixed(2)})`);
  }
  kit.check((await kit.status()) === 'recorded' && (await kit.tableRows()) === 4, 'four rows in the table');
  const mains = num(await kit.text('res-mains'), /mains frequency = ([\d.]+) Hz/); kit.check(mains > 47.5 && mains < 52.5, `the mains frequency is ${mains} Hz (50 ± 2.5)`);
  kit.check(/÷ 1/.test((await kit.text('res-mains')) ?? ''), `with the divisor 1: ${await kit.text('res-mains')}`);
  const gr = num(await kit.text('res-graph'), /mains ([\d.]+) Hz/); kit.check(Math.abs(gr - mains) < 1.2, `the graph's slope gives ${gr} Hz for the mains`);
  kit.check((await flags(kit)).length === 0, `a careful run raises no flag (${(await flags(kit)).join(', ') || 'none'})`);
  kit.check((await plotLabel(kit, 'l (cm) against √T')) !== null, 'the graph of length against √T is drawn');
  kit.check(!(await kit.text('truth-mains')), 'what the mains really was stays hidden');

  /* ── The divisor that does not go with the magnet ──────────────────────────────────────────── */
  await kit.option('mult', '2'); kit.check((await flags(kit)).includes('multiplier'), 'a divisor of 2 for the horseshoe magnet raises the flag');
  kit.check(/÷ 2/.test((await kit.text('res-mains')) ?? '') && /÷ 2/.test((await kit.text('r-mult')) ?? ''), `and the mains reads ${await kit.text('res-mains')}`); await kit.option('mult', '1');
  kit.check(!(await flags(kit)).includes('multiplier'), 'back to 1 clears it');

  /* ── The hanger left out, one eye ──────────────────────────────────────────────────────────── */
  await kit.option('count', 'weights'); await kit.eval((s) => { s.setLoad(2); s.tap(); s.centreRider(); }); await kit.slider('span', Math.round((await resonance(kit)) * 20) / 20); await advance(kit, 2); await kit.action('record');
  kit.check((await flags(kit)).includes('hanger'), 'a row with the hanger not counted raises the flag'); await kit.option('count', 'both'); await kit.action('drop-row');
  await kit.option('eye', 'fixed'); await kit.eval((s) => { s.setLoad(2); s.tap(); s.centreRider(); }); await kit.slider('span', Math.round((await resonance(kit)) * 20) / 20); await advance(kit, 2); await kit.action('record');
  kit.check((await flags(kit)).includes('parallax'), 'a row read from one place raises the parallax flag'); await kit.action('drop-row'); await kit.option('eye', 'each');

  /* ── Reveal ────────────────────────────────────────────────────────────────────────────────── */
  await kit.action('reveal'); kit.check(/The mains was (49|50)\.\d\d Hz on average/.test((await kit.text('truth-mains')) ?? ''), `after reveal the grid's real frequency is shown: ${await kit.text('truth-mains')}`);
  kit.check(/diameter was/.test((await kit.text('truth-mu')) ?? ''), `and the wire's truth: ${await kit.text('truth-mu')}`);
  kit.check((await kit.page.evaluate(() => document.querySelectorAll('[data-truth-row]').length)) === 4, 'with a line for every row');

  /* ── Steel and the electromagnet: twice the mains ──────────────────────────────────────────── */
  await kit.select('wire', 'steel'); kit.check((await kit.eval((s) => s.rows.length)) === 0, 'a steel wire on the box: the notebook starts again');
  await kit.option('driver', 'electromagnet'); await kit.option('mult', '2'); await kit.action('oil');
  if ((await state(kit)).supply !== 'on') await kit.action('on');
  for (const nW of [0, 3, 7, 11]) {
    const r = await takeLoad(kit, nW);
    kit.check(Number.isFinite(r.lo) && Number.isFinite(r.hi), `steel ${(0.25 + nW * 0.25).toFixed(2)} kg with the electromagnet: the rider goes at ${r.lo.toFixed(2)} / ${r.hi.toFixed(2)} cm, the wire resonates at ${r.l0.toFixed(2)}`);
  }
  const m2 = num(await kit.text('res-mains'), /mains frequency = ([\d.]+) Hz/); const d2 = num(await kit.text('res-driven'), /: ([\d.]+)/);
  kit.check(m2 > 47.5 && m2 < 52.5 && d2 > 95 && d2 < 105, `the electromagnet drives the wire at ${d2} Hz and the mains comes out ${m2} Hz`);
  kit.check((await flags(kit)).length === 0, `and raises no flag (${(await flags(kit)).join(', ') || 'none'})`);
  await kit.option('mult', '1'); kit.check((await flags(kit)).includes('multiplier') && num(await kit.text('res-mains'), /mains frequency = ([\d.]+) Hz/) > 95, 'forgetting to halve gives about 100 Hz and the flag'); await kit.option('mult', '2');

  /* ── The electromagnet under brass, and the wire on the mains ──────────────────────────────── */
  await kit.select('wire', 'brass'); kit.check(/electromagnet/.test((await kit.text('r-driver')) ?? ''), 'the magnet stays as it was when the wire is changed'); await kit.action('on');
  kit.check((await kit.status()) === 'no-pull', `an electromagnet under a brass wire: ${await kit.status()}`);
  await kit.option('driver', 'permanentMagnet'); await kit.option('mult', '1');
  await kit.option('source', 'mains'); await kit.action('on');
  kit.check((await state(kit)).wire === 'burnt' && (await kit.status()) === 'burnt', 'a wire connected to the 230 V mains burns through, and the status says so');
  kit.check(/burnt through/.test((await kit.text('r-wire')) ?? ''), `the wire's readout says: ${await kit.text('r-wire')}`);
  await kit.action('new-wire'); kit.check((await state(kit)).wire === 'sound' && (await kit.eval((s) => s.source)) === 'transformer', 'a new wire is sound, and the lead is back on the transformer');
  await kit.option('speed', '1'); await kit.frames(30); kit.check(/s/.test((await kit.text('r-clock')) ?? ''), 'at real time the bench clock runs');
}
