/**
 * Scenario probe for XII-PHY-A03: a student at the bridge with two coils, through the real interface in a real GL context. Leads are fixed by clicking the binding posts or by
 * choosing their two ends; the galvanometer needle is read from the PICTURE; coil A, the two in series (once written under the wrong heading), the two in parallel and coil B are
 * each balanced; and the notebook comes to the laws — with the true values kept back until asked, and the pair of coils changed only with the plug out.
 */
import { seeDial } from '../../../../shared/circuit/eyes.mjs';
import { adv, num, clickPost, wire, findNullByEye } from '../../../../shared/bridge/probeKit.mjs';

const CELL = [['bat.+', 'key.1'], ['key.2', 'br.L1'], ['br.R2', 'bat.-']];
const BOX_LEFT = [['box.A', 'br.L2'], ['box.B', 'br.M1']];
const GALVO = [['g.+', 'br.M2'], ['g.-', 'br.J']];
const SERIES = [['ca.A', 'br.M3'], ['ca.B', 'cb.A'], ['cb.B', 'br.R1']];
const PARALLEL = [['ca.A', 'br.M3'], ['cb.A', 'br.M3'], ['ca.B', 'br.R1'], ['cb.B', 'br.R1']];
const ONLY_B = [['cb.A', 'br.M3'], ['cb.B', 'br.R1']];
const plugsFor = (R) => { const out = []; let left = R; [[50, 7], [20, 6], [20, 5], [10, 4], [5, 3], [2, 2], [2, 1], [1, 0]].forEach(([c, k]) => { if (c <= left + 1e-9) { out.push(k); left -= c; } }); return Array.from({ length: 8 }, (_, k) => !out.includes(k)); };
/* kit.eval hands the function its extra arguments as an ARRAY */
const setBox = (kit, R) => kit.eval((s, a) => a[0].forEach((inn, k) => s.togglePlug('box', k, inn)), plugsFor(R));
const rowOf = (kit) => kit.eval((s) => s.rows.at(-1));

/** Press the jockey where it stands, with the plug in, wait for the needle and write the row; then lift and take the plug out and let the wire cool. */
async function recordHere(kit) {
  await kit.option('key', 'closed'); await kit.option('jockey-press', 'down'); await adv(kit, 3); await kit.action('read-balance');
  await kit.option('jockey-press', 'up'); await kit.option('key', 'open'); await adv(kit, 20);
}

/** The null by eye at the box setting as it stands, then write the row. */
async function balanceByEye(kit, rest) {
  await kit.option('key', 'closed'); const x = await findNullByEye(kit, rest);
  await kit.action('read-balance'); await kit.option('jockey-press', 'up'); await kit.option('key', 'open'); await adv(kit, 20);
  return x;
}

export default async function scenario(kit) {
  await kit.option('speed', '0');
  await kit.page.setViewportSize({ width: 1600, height: 900 }); await kit.frames(4);
  kit.check((await kit.status()) === 'bare', 'a bare bench says nothing is connected');

  /* ── Coil A alone in the right gap: two leads by clicking the posts in the picture, the rest by the lists ─── */
  await clickPost(kit, 'ca.A'); await clickPost(kit, 'br.M3'); await clickPost(kit, 'ca.B'); await clickPost(kit, 'br.R1');
  kit.check((await kit.eval((s) => s.leads.length)) === 2, 'four clicks on four binding posts fix two leads: coil A across the right gap');
  await wire(kit, [...CELL, ...BOX_LEFT, ...GALVO]);
  kit.check((await kit.eval((s) => s.leads.length)) === 9 && /Leads on the bench — 9/.test((await kit.text('lead-list')) ?? ''), 'nine leads, and the list of leads says so');
  await kit.action('plug-3');
  kit.check(/R = 5 Ω/.test((await kit.text('box-total')) ?? ''), 'a plug taken out: the box says R = 5 Ω');
  await adv(kit, 3); const rest = await seeDial(kit, 'g'); await kit.action('read-zeros');
  kit.check(Math.abs(rest - 30) < 1 && /^3\d\.\d+/.test((await kit.text('zero-rows')) ?? ''), `the needle rests at ${rest.toFixed(2)} divisions with the plug out, and that is written down`);

  /* ── The null for coil A, from the picture ───────────────────────────────────────────────────────── */
  await kit.option('supply', '2'); const xa = await balanceByEye(kit, rest);
  const rA = await rowOf(kit); const tr0 = await kit.eval((s) => s.truth());
  kit.check(rA.ok && rA.unknown === 'A' && rA.arr === 'A' && rA.gap === 'left' && rA.set === 'Pair 1' && Math.abs(rA.l - xa) < 0.6, `coil A: R = ${rA.R} Ω, l = ${rA.l} cm, written as ${rA.unknown}, and the leads make ${rA.arr}`);
  kit.check(Math.abs(rA.S - (tr0.aGap - 0.1)) < 0.15, `S = ${rA.S} Ω for coil A (the coil is ${tr0.A} Ω, with its two leads ${tr0.aGap.toFixed(2)}; the box is a tenth of an ohm more than it says)`);

  /* ── The coils in series — but the row is written under “Coil A”: the notebook says so ─────────────── */
  await kit.action('clear-leads'); await wire(kit, [...CELL, ...BOX_LEFT, ...SERIES, ...GALVO]);
  await setBox(kit, 13);
  await balanceByEye(kit, rest);
  const rBad = await rowOf(kit);
  kit.check(rBad.ok && rBad.unknown === 'A' && rBad.arr === 'series' && /written as A, but the leads make series/.test(rBad.note), `the same bench written under the wrong heading: the row says “${rBad.note}”`);
  const flags1 = (await kit.text('res-flags')) ?? '';
  kit.check(/written as coil a, but the leads on the bench joined the coils series/i.test(flags1), 'and the notebook flags it, saying what the leads made');
  await kit.action('drop-row');
  kit.check((await kit.tableRows()) === 1 && !/written as coil a/i.test((await kit.text('res-flags')) ?? ''), 'a slip of the pen is struck out: one row left, and the flag goes with it');
  await kit.option('label', 'series'); await recordHere(kit);
  const rS = await rowOf(kit);
  kit.check(rS.ok && rS.unknown === 'series' && rS.arr === 'series' && Math.abs(rS.S - (tr0.seriesGap - 0.1)) < 0.25, `written as series, with the leads agreeing: S = ${rS.S} Ω (the two coils with the leads that join them make ${tr0.seriesGap.toFixed(2)})`);

  /* ── In parallel (a smaller R, so that the null stays near the middle) ─────────────────────────────── */
  await kit.option('label', 'parallel'); await kit.action('clear-leads'); await wire(kit, [...CELL, ...BOX_LEFT, ...PARALLEL, ...GALVO]);
  await setBox(kit, 3); await balanceByEye(kit, rest);
  const rP = await rowOf(kit);
  kit.check(rP.ok && rP.arr === 'parallel' && rP.l > 35 && rP.l < 65 && Math.abs(rP.S - (tr0.parallelGap - 0.1)) < 0.2, `in parallel with R = 3 Ω the null is at ${rP.l} cm and S = ${rP.S} Ω (the leads make ${tr0.parallelGap.toFixed(2)})`);

  /* ── Coil B alone ───────────────────────────────────────────────────────────────────────────────── */
  await kit.option('label', 'B'); await kit.action('clear-leads'); await wire(kit, [...CELL, ...BOX_LEFT, ...ONLY_B, ...GALVO]);
  await setBox(kit, 8); await balanceByEye(kit, rest);
  const rB = await rowOf(kit);
  kit.check(rB.ok && rB.arr === 'B' && Math.abs(rB.S - (tr0.bGap - 0.1)) < 0.2, `coil B: S = ${rB.S} Ω (coil ${tr0.B} Ω, ${tr0.bGap.toFixed(2)} with its leads)`);

  /* ── What it comes to: the laws, from the notebook alone ──────────────────────────────────────────── */
  const order = (await kit.text('res-order')) ?? '';
  const pS = num(await kit.text('pred-series'), /([\d.]+)\s*±/); const pP = num(await kit.text('pred-parallel'), /([\d.]+)\s*±/);
  const signed = (t) => { const m = /([+−-]?[\d.]+)\s*%/.exec(t ?? ''); return m ? Number(m[1].replace('−', '-')) : NaN; };
  const dS = signed(await kit.text('diff-series')); const dP = signed(await kit.text('diff-parallel'));
  kit.check(Math.abs(pS - (rA.S + rB.S)) < 0.5 && pS > 11 && pS < 14, `the law's series value from your own coils is ${pS} Ω`);
  kit.check(pP > 2.6 && pP < 3.4, `and its parallel value ${pP} Ω`);
  kit.check(Math.abs(dS) < 6 && Math.abs(dP) < 6, `measured against the law: series ${dS} %, parallel ${dP} % (single readings, one arrangement each, so the end resistances are still in)`);
  kit.check(/Series is greater than each coil alone/.test(order) && /parallel is smaller than each/.test(order), `“${order}”`);
  kit.check(!/The bench, as it really was/.test((await kit.text('results')) ?? ''), 'the true values are kept back until asked');
  kit.check((await kit.tableRows()) === 4, 'four lines in the notebook table');
  await kit.action('reveal');
  const shown = (await kit.text('res-truth')) ?? '';
  kit.check(/Coil A 4\.740 Ω/.test(shown) && /coil B 8\.230 Ω/.test(shown) && /Pair 1/.test(shown), 'asked, it shows what the bench really was: the two coils, to the milliohm');

  /* ── Other coils: only with the plug out; the rows stay, the analysis follows the coils on the bench ── */
  await kit.option('key', 'closed'); await kit.option('pair', '1');
  kit.check((await kit.status()) === 'key-first' && (await kit.eval((s) => s.pair)) === 0, 'other coils are refused while the plug is in');
  await kit.option('key', 'open'); await kit.option('pair', '1');
  kit.check((await kit.eval((s) => s.pair)) === 1 && /Pair 2/.test((await kit.text('r-pair')) ?? ''), 'with the plug out, Pair 2 is fitted');
  kit.check((await kit.tableRows()) === 4 && /—/.test((await kit.text('res-A')) ?? '') && !/Coil A 4\.740/.test((await kit.text('results')) ?? ''), 'the four rows stay in the table, but what the notebook comes to is for the coils on the bench: nothing yet');
  await kit.action('reset');
  kit.check((await kit.eval((s) => s.pair)) === 0 && /^\d/.test((await kit.text('res-A')) ?? ''), 'a fresh bench puts the first pair back, and the notebook is read for it again');
}
