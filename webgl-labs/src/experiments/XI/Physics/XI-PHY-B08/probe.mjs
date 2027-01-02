/**
 * Scenario probe for XI-PHY-B08: a student at the sonometer, through the real interface in a real GL context. The bridge edges are read from the PICTURES of them (the lens over each edge:
 * the millimetre tick under the hair and how far the hair is from it), from over each edge and from one place; the fork is struck with the button, the bridge brought up to the place with
 * the slider and the half-millimetre buttons until the rider goes, the length written with the button; the table, the results, the graph and the verdicts must agree with what was done;
 * the wire's truth is kept back until asked; and the guards, the hard strike, the pulley and another wire each have to show themselves.
 */
import * as S from '../../../../shared/sonometer/physics.js';

const PX = 10;
/** What the picture says: the tick under the hair and how far the hair is from it, in centimetres of the scale. */
async function seeEdge(kit, side) {
  return kit.page.evaluate(({ side: sd, px }) => {
    const svg = document.querySelector(`[data-probe="edge-${sd}"]`); if (!svg) return NaN;
    const hair = Number(svg.getAttribute('data-hair-x'));
    const ticks = [...svg.querySelectorAll('line[data-mm]')].map((l) => ({ mm: Number(l.getAttribute('data-mm')), x: Number(l.getAttribute('x1')) }));
    const near = ticks.reduce((a, b) => (Math.abs(b.x - hair) < Math.abs(a.x - hair) ? b : a));
    return (near.mm + (hair - near.x) / px) / 10;                                  // the scale reads larger to the right
  }, { side, px: PX });
}
const plotLabel = (kit, label) => kit.page.evaluate((l) => { const el = document.querySelector(`svg[data-probe="plot"][aria-label^="${l}"]`); return el ? el.textContent : null; }, label);
const num = (t, re) => Number(String(t ?? '').match(re)?.[1]);
const flags = (kit) => kit.page.evaluate(() => [...document.querySelectorAll('[data-flag]')].map((e) => e.getAttribute('data-flag')));
const advance = (kit, sec) => kit.eval((s, a) => s.advance(a[0]), sec);
const state = (kit) => kit.eval((s) => ({ rider: s.riderState, drive: s.driveState, span: s.span * 100, rows: s.rows.length, nW: s.nW }));
/** Where the wire resonates now (cm of span), worked out here from the bench's own constants. */
async function resonance(kit, n = 1) {
  const t = await kit.eval((s) => { const ph = s.truth(); return { P: ph.P, T: ph.T, mu: ph.mu, edges: s.hidden.edgeL + s.hidden.edgeR, err: s.hidden.forkErr[s.forkId], forkId: s.forkId }; });
  return (S.resonantL(t.P, n, S.FORKS[t.forkId] * (1 + t.err), t.T, t.mu) - t.edges) * 100;
}
/** Bring the bridge up to the place from one side with the buttons, a half millimetre at a time, until the rider is off; returns the span (cm) where it went. */
async function findFrom(kit, dir) {
  const l0 = await resonance(kit);
  await kit.slider('span', Math.round((l0 - dir * 0.9) * 20) / 20); await kit.action('strike'); await advance(kit, 2); await kit.action('new-rider');
  for (let i = 0; i < 90; i += 1) {
    await advance(kit, 0.3); const s = await state(kit); if (s.rider === 'thrown') return s.span;
    await kit.action(dir > 0 ? 'bp05' : 'bm05');
  }
  return NaN;
}

export default async function scenario(kit) {
  await kit.option('speed', '0');
  await kit.page.setViewportSize({ width: 1600, height: 900 }); await kit.frames(4);
  kit.check((await kit.status()) === 'idle', 'a sonometer with no fork struck says to strike one');

  /* ── The bridge edges, from the pictures ──────────────────────────────────────────────────── */
  let l = await seeEdge(kit, 'left'); let r = await seeEdge(kit, 'right');
  kit.check(Math.abs(l - 15) < 0.06 && Math.abs(r - 35) < 0.06, `through the lenses the fixed bridge stands at ${l.toFixed(2)} cm and the movable one at ${r.toFixed(2)}: the span is ${(r - l).toFixed(2)} cm`);
  await kit.option('eye', 'fixed'); const lf = await seeEdge(kit, 'left'); const rf = await seeEdge(kit, 'right'); await kit.option('eye', 'each');
  kit.check(Math.abs((rf - lf) / (r - l) - 1.0504) < 0.004, `from one place the scale seems stretched: the span reads ${(rf - lf).toFixed(2)} cm for ${(r - l).toFixed(2)} (${(100 * ((rf - lf) / (r - l) - 1)).toFixed(1)} % long)`);
  await kit.slider('span', 24); r = await seeEdge(kit, 'right'); kit.check(Math.abs(r - 39) < 0.06, `the bridge moved to 24 cm: its lens shows ${r.toFixed(2)} cm at the edge`);
  await kit.slider('span', 20);

  /* ── The pulley, the weights, the guards ───────────────────────────────────────────────────── */
  kit.check(/dry/.test((await kit.text('r-pulley')) ?? ''), 'the pulley is dry to begin with');
  await kit.action('oil'); await kit.action('oil'); kit.check((await kit.status()) === 'oiled', 'oiling twice says it is already oiled'); await kit.action('tap');
  kit.check(/oiled, freed by a tap/.test((await kit.text('r-pulley')) ?? ''), `the pulley reads: ${await kit.text('r-pulley')}`);
  await kit.action('remove'); await kit.action('remove'); kit.check((await kit.status()) === 'none-on', 'no weight can come off a hanger that has none');
  await kit.eval((s) => s.setLoad(7)); await kit.action('add'); kit.check((await kit.status()) === 'all-on', 'and none can go on past the last');
  await kit.eval((s) => s.setLoad(1)); await kit.action('tap');
  kit.check(/1\.0 kg in all/.test((await kit.text('r-load')) ?? ''), `the load reads ${await kit.text('r-load')}: a weight and the hanger`);

  /* ── The fork, the rider, a bridge off the place ───────────────────────────────────────────── */
  await kit.action('strike'); kit.check((await kit.status()) === 'struck', 'a fork struck on the pad says so'); kit.check(/256 Hz, rung 0 s ago/.test((await kit.text('r-fork')) ?? ''), `the fork reads ${await kit.text('r-fork')}`);
  await kit.slider('span', 17); await advance(kit, 4); kit.check((await state(kit)).rider === 'on', 'three centimetres short of the place the rider stays on the wire');
  kit.check((await kit.status()) === 'ringing', 'the status says to slide the bridge');
  await kit.slider('rider', 0.3); kit.check(/30 % along/.test((await kit.text('r-rider')) ?? ''), `the rider moved to ${await kit.text('r-rider')}`);
  await kit.slider('rider', 0.5);

  /* ── Four forks, each from both sides, each recorded ───────────────────────────────────────── */
  const forks = ['f256', 'f288', 'f320', 'f384'];
  for (const id of forks) {
    await kit.option('fork', id);
    const lo = await findFrom(kit, +1); const hi = await findFrom(kit, -1);
    const l0 = await resonance(kit);
    kit.check(Number.isFinite(lo) && Number.isFinite(hi) && lo < l0 + 0.05 && hi > l0 - 0.05 && hi - lo < 0.7, `${id}: the rider goes at ${lo.toFixed(2)} cm from below and ${hi.toFixed(2)} from above; the wire resonates at ${l0.toFixed(2)}`);
    await kit.slider('span', Math.round(((lo + hi) / 2) * 20) / 20);
    const le = await seeEdge(kit, 'left'); const ri = await seeEdge(kit, 'right');
    await kit.action('record'); const row = await kit.eval((s) => s.rows.at(-1).lcm);
    kit.check(Math.abs(row - (ri - le)) < 0.12, `${id}: the length written, ${row.toFixed(2)} cm, is what the two lenses show (${(ri - le).toFixed(2)})`);
  }
  kit.check((await kit.status()) === 'recorded' && (await kit.tableRows()) === 4, 'four rows in the table');
  const hero = await kit.text('res-prod'); const prod = num(hero, /f × l = (\d+)/);
  kit.check(prod > 4600 && prod < 5400, `f × l = ${prod} Hz cm (the sheet's wire at 1 kg: 5000 ± 8 %)`);
  const wave = num(await kit.text('res-v'), /= ([\d.]+) m/); kit.check(wave > 92 && wave < 110, `the wave speed ${wave} m/s`);
  const bad = (await flags(kit)); kit.check(bad.length === 0, `a careful run raises no flag (${bad.join(', ') || 'none'})`);
  kit.check((await plotLabel(kit, 'f (Hz) against 1 / l')) !== null, 'the graph of frequency against 1/l is drawn');
  kit.check(!(await kit.text('truth')), 'what the wire really was stays hidden');

  /* ── The slips ─────────────────────────────────────────────────────────────────────────────── */
  await kit.option('surface', 'bench'); await kit.action('strike'); kit.check((await kit.status()) === 'bench-strike', 'a fork struck on the bench says it was too hard');
  await kit.option('surface', 'pad');
  await kit.eval((s) => { s.setLoad(2); s.tap(); }); await kit.action('strike'); await kit.slider('span', Math.round((await resonance(kit)) * 20) / 20); await advance(kit, 2);
  kit.check((await state(kit)).rider === 'thrown', 'the rider is thrown off when the bridge is at the place'); kit.check((await kit.status()) === 'thrown', 'and the status says so');
  await kit.slider('rider', 0.4); kit.check((await kit.status()) === 'rider-gone', 'a rider that is off cannot be moved');
  await kit.action('record'); kit.check((await flags(kit)).includes('tension'), 'a load changed on the way raises the flag');
  await kit.action('drop-row');

  /* ── Reveal ────────────────────────────────────────────────────────────────────────────────── */
  await kit.action('reveal'); kit.check(/Waves ran along it at/.test((await kit.text('truth-v')) ?? ''), `after reveal the wire’s truth is shown: ${await kit.text('truth-v')}`);
  kit.check((await kit.page.evaluate(() => document.querySelectorAll('[data-truth-row]').length)) === 4, 'with a line for every row');

  /* ── Another wire starts the notebook again ────────────────────────────────────────────────── */
  await kit.select('wire', 'brass'); kit.check((await kit.eval((s) => s.rows.length)) === 0 && /Brass wire/.test((await kit.text('r-wire')) ?? ''), 'a brass wire on the box: the notebook starts again');
  kit.check(!(await kit.text('truth')), 'and the truth is hidden again');
  await kit.option('speed', '1'); await kit.frames(30);
  kit.check(/s/.test((await kit.text('r-clock')) ?? ''), 'at real time the bench clock runs');
}
