/**
 * Scenario probe for XII-PHY-A04: a student at the galvanometer bench, through the real interface in a real GL context. Two leads are fixed by clicking the binding posts and the rest
 * by choosing their ends; a decade box is turned from the panel and from the knob in the 3D scene; the needle is read from the PICTURE; R is chosen for 22 divisions, the shunt is
 * halved by eye at three R; the notebook comes to G and k — with the true values kept back until asked, and a galvanometer put across the cell burning out.
 */
import { seeDial } from '../../../../shared/circuit/eyes.mjs';
import { adv, num, clickPost, wire } from '../../../../shared/bridge/probeKit.mjs';

const REST_OF_LOOP = [['rb.B', 'g.+'], ['g.-', 'cell.-']];
const SHUNT = [['sb.A', 'k2.1'], ['k2.2', 'g.+'], ['sb.B', 'g.-']];
/* kit.eval hands the function its extra arguments as an ARRAY */
const setBox = (kit, id, v) => kit.eval((s, a) => { const dec = a[0] === 'rb' ? [1000, 100, 10, 1] : [100, 10, 1, 0.1]; let left = a[1]; dec.forEach((c, k) => { const d = Math.max(0, Math.min(9, Math.floor(left / c + 1e-9))); left -= d * c; s.setDial(a[0], k, d); }); }, id, v);
const settle = async (kit, sec = 6) => { await adv(kit, sec); await kit.action('tap-g'); await adv(kit, 0.3); };

/** The shunted needle brought to half of what it was (less the rest), by eye: halve the step in S, and wait and tap each time. */
async function halveByEye(kit, raw0, rest) {
  const half = (raw0 + rest) / 2; let lo = 0; let hi = 600; let S = 60; let th = NaN;
  for (let i = 0; i < 14; i += 1) {
    await setBox(kit, 'sb', S); await settle(kit); th = await seeDial(kit, 'g');
    if (Math.abs(th - half) <= 0.12) break;
    if (th > half) hi = S; else lo = S;
    S = Math.round(((lo + hi) / 2) * 10) / 10;
  }
  return { S, th };
}

export default async function scenario(kit) {
  await kit.option('speed', '0');
  await kit.page.setViewportSize({ width: 1600, height: 900 }); await kit.frames(4);
  kit.check((await kit.status()) === 'bare', 'a bare bench says nothing is connected');

  /* ── The loop: two leads by clicking the binding posts in the picture, the rest from the lists ───── */
  await clickPost(kit, 'cell.+'); await clickPost(kit, 'k1.1'); await clickPost(kit, 'k1.2'); await clickPost(kit, 'rb.A');
  kit.check((await kit.eval((s) => s.leads.length)) === 2, 'four clicks on four binding posts fix two leads');
  await wire(kit, [...REST_OF_LOOP, ...SHUNT]);
  kit.check((await kit.eval((s) => s.leads.length)) === 7 && /Leads on the bench — 7/.test((await kit.text('lead-list')) ?? ''), 'seven leads, and the list of leads says so');
  await adv(kit, 3); const rest = await seeDial(kit, 'g'); await kit.action('read-zeros');
  kit.check((await kit.status()) === 'k1-out', 'with K1 out the bench says to note the rest of the needle and set R');
  const truth0 = await kit.eval((s) => s.truth());
  kit.check(Math.abs(rest - truth0.zero) < 0.5 && /0\.\d+ div/.test((await kit.text('res-zero')) ?? ''), `the needle rests at ${rest.toFixed(2)} divisions with the plug out, and that is written down`);

  /* ── R from the panel (▲) and from the knob in the 3D scene ──────────────────────────────────────── */
  for (let i = 0; i < 3; i += 1) await kit.action('rb-up-0');
  for (let i = 0; i < 4; i += 1) await kit.action('rb-up-1');
  kit.check(/3400 Ω/.test((await kit.text('rb-total')) ?? '') && (await kit.text('rb-d0')) === '3' && (await kit.text('rb-d1')) === '4', 'the ▲ buttons turn the ×1000 dial to 3 and the ×100 dial to 4: R is marked 3400 Ω');
  const knob = await kit.page.evaluate(() => window.__circuitPoint('rb', [-0.15 + 0.035, 0.17, 0.046]));
  await kit.page.mouse.click(knob[0], knob[1]); await kit.frames(3);
  kit.check((await kit.eval((s) => s.p.rb.digits.join(''))) === '3500', 'a click on the right half of the ×100 knob in the picture turns it on: R is 3500 Ω');

  /* ── The deflection without the shunt ──────────────────────────────────────────────────────────── */
  await kit.option('k1', 'closed'); await settle(kit, 10);
  const th0 = await seeDial(kit, 'g');
  kit.check(th0 > 20 && th0 < 25, `K1 in, K2 out: the needle stands at ${th0.toFixed(1)} divisions`);
  await kit.action('read-reading'); const r0 = await kit.eval((s) => s.rows.at(-1));
  kit.check((await kit.status()) === 'live', 'and the bench says that current flows and what to do next');
  kit.check(r0.ok && r0.kind === 'open' && r0.R === 3500 && r0.S === null && Math.abs(r0.raw - th0) < 0.45, `recorded: no shunt, R = ${r0.R} Ω, needle ${r0.raw} (the picture says ${th0.toFixed(2)})`);

  /* ── The shunt across, halved by eye ───────────────────────────────────────────────────────────── */
  await kit.option('k2', 'closed'); await settle(kit, 8);
  const h = await halveByEye(kit, r0.raw, rest);
  await kit.action('read-reading'); const r1 = await kit.eval((s) => s.rows.at(-1));
  kit.check((await kit.status()) === 'shunted', 'with K2 in the bench says to bring the needle down to half');
  kit.check(r1.ok && r1.kind === 'shunt' && r1.R === 3500 && r1.S === h.S && Math.abs(r1.raw - h.th) < 0.45, `S = ${h.S} Ω brings the needle to ${h.th.toFixed(2)} (half of ${r0.raw} less the rest is ${((r0.raw + rest) / 2).toFixed(2)}): recorded`);
  const G1 = num(await kit.text('res-G'), /([\d.]+)\s*(?:±|Ω)/);
  kit.check(Math.abs(G1 - 60) < 3.5, `one pair gives G = ${G1} Ω (the sheet’s G = S R/(R − S))`);

  /* ── Two more R ──────────────────────────────────────────────────────────────────────────────────── */
  for (const Rv of [3200, 3800]) {
    await kit.option('k2', 'open'); await setBox(kit, 'rb', Rv); await settle(kit, 10); await kit.action('read-reading');
    const o = await kit.eval((s) => s.rows.at(-1)); await kit.option('k2', 'closed');
    await halveByEye(kit, o.raw, rest); await kit.action('read-reading');
  }
  await kit.option('k2', 'open'); await kit.option('k1', 'open'); await adv(kit, 3);
  kit.check((await kit.tableRows()) === 6, 'six lines in the notebook table');
  const G = num(await kit.text('res-G'), /([\d.]+)\s*(?:±|Ω)/); const Gc = num(await kit.text('res-Gcrude'), /([\d.]+)/);
  const k = num(await kit.text('res-k'), /([\d.]+)\s*µA/); const Ig = num(await kit.text('res-Ig'), /([\d.]+)\s*mA/);
  kit.check(Math.abs(G - 60) < 4, `G = ${G} Ω from three pairs (the curriculum's value is 60 ± 4)`);
  kit.check(Gc < G && G / Gc - 1 < 0.06, `taking G as S gives ${Gc} Ω: a little low (${((G / Gc - 1) * 100).toFixed(1)} %)`);
  kit.check(Math.abs(k - 26) < 3.5 && Math.abs(Ig - 0.78) < 0.12, `k = ${k} µA per division and the current for full scale ${Ig} mA (the curriculum's: about 26 µA and 780 µA)`);
  kit.check((await kit.page.evaluate(() => document.querySelectorAll('[data-probe="plot"] circle').length)) === 3, 'the graph of deflection against R is drawn from the three unshunted readings');
  kit.check(!/The bench, as it really was/.test((await kit.text('results')) ?? ''), 'the true values are kept back until asked');
  kit.check(!(await kit.text('res-flags')), 'a careful notebook has nothing flagged');
  await kit.action('reveal'); const shown = (await kit.text('res-truth')) ?? '';
  kit.check(/G was 60\.00 Ω/.test(shown) && /marked 2 V and was really 2\.060 V/.test(shown), 'asked, it shows what the bench really was: G, and the cell that is not quite its label');

  /* ── The shelf: only with K1 out ───────────────────────────────────────────────────────────────── */
  await kit.option('k1', 'closed'); await kit.option('galv', '1');
  kit.check((await kit.status()) === 'key-first' && (await kit.eval((s) => s.galv)) === 0, 'another galvanometer is refused while K1 is in');
  await kit.option('k1', 'open'); await kit.option('galv', '1');
  kit.check((await kit.eval((s) => s.galv)) === 1 && /Galvanometer 2/.test((await kit.text('r-galv')) ?? ''), 'with K1 out, Galvanometer 2 is on the bench');
  kit.check((await kit.tableRows()) === 6 && !Number.isFinite(num(await kit.text('res-G'), /([\d.]+)/)), 'the six rows stay in the table; what the notebook comes to is for this galvanometer: nothing yet');

  /* ── A galvanometer across a cell ────────────────────────────────────────────────────────────────── */
  await kit.action('reset'); await kit.action('clear-notebook');
  await wire(kit, [['cell.+', 'k1.1'], ['k1.2', 'g.+'], ['g.-', 'cell.-']]);
  await kit.option('k1', 'closed'); await adv(kit, 3);
  kit.check((await kit.eval((s) => s.power)) === 'tripped' && (await kit.eval((s) => s.p.g.burnt)) && /burnt/.test((await kit.status()) ?? ''), 'a galvanometer straight across a cell burns out at once, and the bench says that something has failed');
  await kit.option('k1', 'open'); await kit.action('replace');
  kit.check((await kit.status()) !== 'tripped' && !(await kit.eval((s) => s.p.g.burnt)), 'a new galvanometer is put in');
}
