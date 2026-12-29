/**
 * Scenario probe for XI-PHY-B09: a student at the sonometer for the law of tension, through the real interface in a real GL context. One fork; the load goes up with the slider, the pulley
 * is tapped, the bridge is brought to the place with the slider and the half-millimetre buttons until the rider is thrown, the bridge edges are read from the PICTURES of them, the length
 * and the load are written with the button; the table, the results, the graph and the verdicts must agree with what was done; the hanger left out must show in the numbers and the flags;
 * brass loaded to 8 kg must show in the status and the readouts; the wire's truth is kept back until asked.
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
const state = (kit) => kit.eval((s) => ({ rider: s.riderState, drive: s.driveState, span: s.span * 100, rows: s.rows.length, nW: s.nW, wire: s.wireState }));
async function resonance(kit, n = 1) {
  const t = await kit.eval((s) => { const ph = s.truth(); return { P: ph.P, T: ph.T, mu: ph.mu, edges: s.hidden.edgeL + s.hidden.edgeR, err: s.hidden.forkErr[s.forkId], forkId: s.forkId }; });
  return (S.resonantL(t.P, n, S.FORKS[t.forkId] * (1 + t.err), t.T, t.mu) - t.edges) * 100;
}
/** From one side with the buttons, a half millimetre at a time, until the rider is off; the span (cm) where it went. */
async function findFrom(kit, dir) {
  const l0 = await resonance(kit);
  await kit.slider('span', Math.round((l0 - dir * 0.9) * 20) / 20); await kit.action('strike'); await advance(kit, 2); await kit.action('new-rider');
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
  kit.check((await kit.status()) === 'idle', 'a sonometer with no fork struck says to strike one');
  kit.check(/0\.5 kg|1\.0 kg/.test((await kit.text('r-load')) ?? ''), `the load reads ${await kit.text('r-load')}`);
  await kit.action('oil');

  /* ── Five loads, 0.5 kg to 8 kg, each from both sides, the hanger counted ───────────────────── */
  await kit.option('count', 'both');
  for (const nW of [0, 1, 3, 7, 15]) {
    const r = await takeLoad(kit, nW);
    kit.check(Number.isFinite(r.lo) && Number.isFinite(r.hi) && r.lo < r.l0 + 0.05 && r.hi > r.l0 - 0.05, `${(0.5 + nW * 0.5).toFixed(1)} kg: the rider goes at ${r.lo.toFixed(2)} cm from below and ${r.hi.toFixed(2)} from above; the wire resonates at ${r.l0.toFixed(2)}`);
    kit.check(Math.abs(r.row - r.pic) < 0.12, `${(0.5 + nW * 0.5).toFixed(1)} kg: the length written, ${r.row.toFixed(2)} cm, is what the two lenses show (${r.pic.toFixed(2)})`);
  }
  kit.check((await kit.status()) === 'recorded' && (await kit.tableRows()) === 5, 'five rows in the table');
  const ratio = num(await kit.text('res-ratio'), /l\/√T = ([\d.]+)/); kit.check(ratio > 5.8 && ratio < 6.6, `l/√T = ${ratio} cm/√N (the sheet's wire: 6.24 ± 0.4)`);
  const expo = num(await kit.text('res-expo'), /p = ([\d.]+)/); kit.check(Math.abs(expo - 0.5) < 0.03, `the exponent from the logarithms is ${expo} (½)`);
  const mu = num(await kit.text('res-mu'), /= ([\d.]+) g m/); kit.check(mu > 0.9 && mu < 1.1, `μ = ${mu} g/m from the slope (9.8 × 10⁻⁴ kg/m)`);
  kit.check(/×1\.9|×2\.0/.test((await kit.text('res-quad')) ?? ''), `a fourfold load: ${await kit.text('res-quad')}`);
  kit.check((await flags(kit)).length === 0, `a careful run raises no flag (${(await flags(kit)).join(', ') || 'none'})`);
  kit.check((await plotLabel(kit, 'l (cm) against √T')) !== null, 'the graph of length against √T is drawn');
  kit.check(!(await kit.text('truth')), 'what the wire really was stays hidden');

  /* ── The hanger left out ───────────────────────────────────────────────────────────────────── */
  await kit.option('count', 'weights'); await kit.eval((s) => { s.setLoad(5); s.tap(); s.centreRider(); s.strikeFork(); }); await kit.slider('span', Math.round((await resonance(kit)) * 20) / 20); await advance(kit, 2); await kit.action('record');
  kit.check((await flags(kit)).includes('hanger'), 'a row with the hanger not counted raises the flag'); await kit.option('count', 'both'); await kit.action('drop-row');
  kit.check(!(await flags(kit)).includes('hanger'), 'dropping it clears the flag');

  /* ── The slips ─────────────────────────────────────────────────────────────────────────────── */
  await kit.option('surface', 'bench'); await kit.action('strike'); kit.check((await kit.status()) === 'bench-strike', 'a fork struck on the bench says it was too hard'); await kit.option('surface', 'pad');
  await kit.option('fork', 'f320'); await kit.eval((s) => { s.setLoad(5); s.tap(); s.centreRider(); s.strikeFork(); }); await kit.slider('span', Math.round((await resonance(kit)) * 20) / 20); await advance(kit, 2); await kit.action('record');
  kit.check((await flags(kit)).includes('forks'), 'a fork changed on the way raises the flag'); await kit.action('drop-row'); await kit.option('fork', 'f256');
  await kit.slider('rider', 0.4); await kit.action('new-rider'); await kit.slider('rider', 0.4); kit.check(/40 % along/.test((await kit.text('r-rider')) ?? ''), `the rider moved to ${await kit.text('r-rider')}`);

  /* ── Reveal ────────────────────────────────────────────────────────────────────────────────── */
  await kit.action('reveal'); kit.check(/Its diameter was/.test((await kit.text('truth-mu')) ?? ''), `after reveal the wire’s truth is shown: ${await kit.text('truth-mu')}`);
  kit.check(/yields at a tension of/.test((await kit.text('truth-yield')) ?? ''), `and where it yields: ${await kit.text('truth-yield')}`);
  kit.check((await kit.page.evaluate(() => document.querySelectorAll('[data-truth-row]').length)) === 5, 'with a line for every row');

  /* ── Brass at 8 kg ─────────────────────────────────────────────────────────────────────────── */
  await kit.select('wire', 'brass'); kit.check((await kit.eval((s) => s.rows.length)) === 0 && /Brass wire/.test((await kit.text('r-wire')) ?? ''), 'a brass wire on the box: the notebook starts again');
  await kit.slider('load', 15); await kit.action('tap'); await advance(kit, 40); await kit.action('tap');
  kit.check((await state(kit)).wire === 'stretched', 'brass held at 8 kg is past its elastic limit'); kit.check((await kit.status()) === 'stretched', `and the status says so`);
  kit.check(/stretching/.test((await kit.text('r-wire')) ?? ''), `the wire’s readout says: ${await kit.text('r-wire')}`);
  await kit.action('new-wire'); kit.check((await state(kit)).wire === 'sound', 'a new wire is sound');
  await kit.option('speed', '1'); await kit.frames(30); kit.check(/s/.test((await kit.text('r-clock')) ?? ''), 'at real time the bench clock runs');
}
