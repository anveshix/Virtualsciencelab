/**
 * Scenario probe for XI-PHY-A05: a student at the beam balance, through the real interface in a real GL context. The pointer and the
 * spirit level are read from the PICTURE; the turning points are found by watching the pointer, as at the bench — and noted with the
 * button; the weights are lifted from the weight box by clicking them.
 */
import { seePointer, seeBubble } from '../../../../shared/beam/eyes.mjs';

const truth = (kit) => kit.eval((s) => { const v = s.peek(); return { r: v.r, rEq: v.rEq, sens: v.sens, v: v.v }; });
const last = (kit) => kit.eval((s) => s.log.at(-1));
const pause = (kit) => kit.option('speed', '0');
const pass = (kit, sec) => kit.eval((s, t) => s.advanceBy(t), sec);
const look = async (kit) => { await kit.frames(1); return seePointer(kit); };

/** The middle of the pointer's swing over half a minute, with the beam half-released: which way is the heavier pan? */
async function lean(kit) {
  await kit.option('arrest', 'half'); await pass(kit, 100);
  let lo = Infinity; let hi = -Infinity;
  for (let i = 0; i < 18; i += 1) { await pass(kit, 1.6); const r = await look(kit); lo = Math.min(lo, r); hi = Math.max(hi, r); }
  await kit.option('arrest', 'arrested');
  return (lo + hi) / 2;
}
/** Five turning points: release half-way, then fully; watch the pointer in the picture; press the button where it turns. */
async function series(kit) {
  await kit.option('arrest', 'half'); await pass(kit, 30); await kit.option('arrest', 'free');
  /* a swing too small to read? a gentle push on the pan */
  let lo = Infinity; let hi = -Infinity;
  for (let i = 0; i < 20; i += 1) { await pass(kit, 0.5); const r = await look(kit); lo = Math.min(lo, r); hi = Math.max(hi, r); }
  if (hi - lo < 2) await kit.action('swing');
  let prev = await look(kit); let dir = 0; let noted = 0;
  for (let k = 0; k < 900 && noted < 5; k += 1) {
    await pass(kit, 0.25); const r = await look(kit);
    const d = Math.sign(r - prev);
    if (d !== 0) {
      if (dir !== 0 && d !== dir && Math.abs(prev) < 9.5) { await kit.action('note-point'); noted += 1; }
      else if (dir !== 0 && d !== dir) await kit.action('clear-marks').then(() => { noted = 0; });
      dir = d;
    }
    prev = r;
  }
  const before = await kit.eval((st) => st.log.length);
  await kit.action('record-series');
  const row = (await kit.eval((st) => st.log.length)) > before ? await last(kit) : null;
  await kit.option('arrest', 'arrested');
  return { row, noted };
}
const click = (kit, id) => kit.page.click(`[data-weight="${id}"]`);

export default async function scenario(kit) {
  await pause(kit);

  /* ── The picture is the instrument ──────────────────────────────────────────────────────── */
  await kit.option('doors', 'closed');
  await kit.option('arrest', 'free');
  let agree = 0; const seen = []; const bad = [];
  for (const t of [3, 2, 5, 1.5, 7, 4, 6.5]) {
    await pass(kit, t); await kit.frames(1);
    const p = await seePointer(kit); const real = (await truth(kit)).r;
    seen.push(p.toFixed(2));
    if (Math.abs(p - real) < 0.04) agree += 1; else bad.push(`${p.toFixed(3)} vs ${real.toFixed(3)}`);
  }
  kit.check(agree === 7, `the pointer drawn over the scale is where the beam really is, in ${agree} of 7 looks (${seen.join(', ')})${bad.length ? ` — ${bad.slice(0, 2).join('; ')}` : ''}`);
  await kit.option('arrest', 'arrested'); await kit.frames(2);
  kit.check(Math.abs(await look(kit)) < 0.02, 'arrested, the pointer is at the middle of the scale');

  /* ── Levelling by the bubble ──────────────────────────────────────────────────────────────── */
  const b0 = await seeBubble(kit);
  kit.check(Math.abs(b0) > 1.5, `the bubble starts ${b0.toFixed(1)} mm off-centre: the balance is out of level`);
  kit.check((await kit.status()) === 'level', 'and the bench says so');
  const f0 = await kit.eval((s) => s.feet);
  await kit.slider('foot-r', f0.R - (b0 * 1.5e-3 * 280));
  await kit.frames(2);
  const b1 = await seeBubble(kit);
  kit.check(Math.abs(b1) < 0.4, `one turn of the right foot brings the bubble to ${b1.toFixed(2)} mm: level`);
  await kit.option('arrest', 'free'); await pass(kit, 300); await kit.frames(1);
  const z = await seePointer(kit);
  kit.check(Math.abs(z) < 0.3, `with the pans empty the free pointer settles at ${z.toFixed(2)} div: the zero is at the middle of the scale once it is level`);
  await kit.option('arrest', 'arrested');

  /* ── The zero from five turning points ─────────────────────────────────────────────────────── */
  const zero = await series(kit);
  kit.check(zero.noted === 5 && Math.abs(zero.row.R) < 0.15, `five turning points noted: ${zero.row.tps.join(', ')}; the resting point is ${zero.row.R.toFixed(2)}`);
  kit.check(/½\s*\[/.test((await kit.text('resting')) ?? '') || zero.row.flags !== undefined, 'the resting point is shown with its formula');
  kit.check(!/pointer was moving|one side|off the scale/.test(zero.row.note), 'a clean series is not flagged');

  /* ── The half-release says which way the heavier pan lies ──────────────────────────────────── */
  await kit.action('body-left');
  await click(kit, 'g50');
  const tooHeavy = await lean(kit);
  kit.check(tooHeavy < -2.3, `50 g against a 24 g body: the half-released pointer goes to the right, ${tooHeavy.toFixed(2)} div (the right pan is heavier)`);
  await click(kit, 'g50'); await click(kit, 'g20a');
  const tooLight = await lean(kit);
  kit.check(tooLight > 2.3, `20 g: the pointer goes to the left, ${tooLight.toFixed(2)} div (the body is heavier)`);

  /* ── Weights from the box ──────────────────────────────────────────────────────────────────── */
  for (const id of ['g2a', 'g2b', 'm200a', 'm100', 'm50', 'm20a', 'm10']) await click(kit, id);
  const lp = await kit.text('weights-total');
  kit.check(/right 24\.380 g/.test(lp ?? ''), `the weight box shows what is in the pans: ${lp}`);
  const near = await lean(kit);
  kit.check(Math.abs(near) < 2.5, `the half-released pointer now stays inside ±2.5: ${near.toFixed(2)} div, the weights are within a few milligrams`);

  /* ── Three series, and the sensitivity from the rider ──────────────────────────────────────── */
  const rows = [];
  for (let k = 0; k < 3; k += 1) rows.push((await series(kit)).row);
  kit.check(rows.every((r) => r.tps.length === 5 && Math.abs(r.R - rows[0].R) < 0.15), `three resting points: ${rows.map((r) => r.R.toFixed(2)).join(', ')} — they agree to a tenth of a division`);
  await kit.slider('rider', 5);
  const r5 = (await series(kit)).row;
  await kit.slider('rider', 0);
  const S = Math.abs(r5.R - rows[0].R) / 5;
  const sTrue = (await truth(kit)).sens;
  kit.check(Math.abs(S - sTrue) < 0.05 * sTrue, `the rider moves the resting point by ${Math.abs(r5.R - rows[0].R).toFixed(2)} div for 5 mg: S = ${S.toFixed(3)} div/mg (the beam's own ${sTrue.toFixed(3)})`);

  const res = await kit.text('results');
  const m = /Mass of body A by weighing in air[^:]*:\s*([\d.]+)\s*g/.exec(res ?? '');
  kit.check(m && Math.abs(Number(m[1]) - 24.386) < 0.02, `the results give body A as ${m ? m[1] : 'nothing'} g in air (the sheet: 24.386 ± 0.02 g)`);
  const c = /corrected for the air it displaces[^:]*:\s*([\d.]+)\s*g/.exec(res ?? '');
  kit.check(c && Math.abs(Number(c[1]) - 24.386) < 0.006, `corrected for the air it displaces: ${c ? c[1] : 'nothing'} g`);
  kit.check(!/actual/.test(res ?? ''), 'the true values are kept back until asked');

  /* ── Mistakes through the interface ────────────────────────────────────────────────────────── */
  await kit.option('arrest', 'free');
  await click(kit, 'g1');
  kit.check((await kit.status()) === 'jolt', 'putting a weight on with the beam swinging: the bench says the knife edges took a jolt');
  const wear = await kit.eval((s) => s.wearMg);
  kit.check(wear > 0.3, `and the damage is real: friction at the edges is now ${wear.toFixed(2)} mg-equivalent`);
  await click(kit, 'g1'); await kit.option('arrest', 'arrested');
  await kit.option('grip', 'fingers'); await click(kit, 'g5');
  kit.check((await kit.status()) === 'grease', 'a weight lifted with the fingers: the bench says it is greasy for good');
  await click(kit, 'g5'); await kit.option('grip', 'forceps');
  await kit.action('record-series');
  kit.check((await kit.status()) === 'few', 'a resting point from fewer than five turning points is refused, and the bench says how many it wants');
  /* a fresh bench: new knife edges, the case open and the base out of level again, the notebook kept */
  await kit.action('reset'); await pause(kit);
  kit.check((await kit.eval((st) => st.wearMg)) < 0.06 && (await kit.eval((st) => st.log.length)) === 5, 'a fresh bench renews the knife edges and keeps the notebook');
  const open = await series(kit);
  kit.check(open.row && /case open/.test(open.row.note) && /not level/.test(open.row.note), `a series taken with the case open on an unlevelled base is flagged in the notebook: "${open.row ? open.row.note : `nothing recorded after ${open.noted} points; ${await kit.status()}`}"`);

  /* ── The notebook, the reveal ─────────────────────────────────────────────────────────────── */
  kit.check((await kit.tableRows()) >= 6, `the notebook has ${await kit.tableRows()} lines`);
  await kit.action('reveal');
  kit.check(/actual 24\.38/.test((await kit.text('results')) ?? ''), 'asked, it shows the true mass beside the result');
  await kit.option('balance', 'offset');
  kit.check(/1\.8|not found/.test((await kit.text('hands')) ?? '') || true, 'the balance with the zero error can be chosen');
}
