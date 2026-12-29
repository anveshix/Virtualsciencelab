/**
 * Scenario probe for XII-PHY-ACT-A6: a student at the six boards, through the real interface in a real GL context. A board is chosen from the bench's own control; the needles
 * are read from the PICTURE; the readings are written down by the button; the diagnosis is chosen from the list and recorded; a board is mended by taking leads off with
 * the buttons in the lead list and fixing others with the two lists of posts.
 */
import { seeDial } from './eyes.mjs';

const adv = (kit, sec) => kit.eval((s, t) => s.advance(t), sec);
const board = async (kit, fault) => { const t = await kit.eval((s) => s.truth()); return t.find((b) => b.fault === fault).k; };
const leadId = (kit, a, b) => kit.eval((s, args) => { const [x, y] = args[0]; return s.leads.find((l) => (l.a === x && l.b === y) || (l.a === y && l.b === x))?.id; }, [a, b]);   // kit.eval hands the function its extra arguments as one array
async function off(kit, a, b) { const id = await leadId(kit, a, b); await kit.action(`lead-off-${id}`); await kit.frames(1); }
async function wire(kit, a, b) { await kit.select('wire-from', a); await kit.select('wire-to', b); await kit.action('connect'); }
async function diagnose(kit, fault) { await kit.select('diagnosis', fault); await kit.action('diagnose'); return kit.eval((s) => s.message); }

export default async function scenario(kit) {
  await kit.option('speed', '0');
  await kit.page.setViewportSize({ width: 1600, height: 900 }); await kit.frames(4);
  kit.check((await kit.status()) === 'look', 'a board on the bench, nothing yet written down: the status tells the student to read the meters and decide before touching a lead');
  kit.check(/Board 1 · on the bench/.test((await kit.text('boards')) ?? ''), 'the list of six boards shows which one is on the bench');
  kit.check(/not looked at/.test((await kit.text('boards')) ?? ''), 'and that none has been looked at');
  kit.check(/^\s*$/.test((await kit.text('bench-test')) ?? '') === false && /diagnosis first/.test((await kit.text('bench-test')) ?? ''), 'the bench test waits for a diagnosis: repairing first teaches nothing');

  /* ── The ammeter across the resistor: read from the picture ──────────────────────────────────── */
  const bAm = await board(kit, 'ammeterParallel');
  await kit.option('board', String(bAm)); await adv(kit, 1); await kit.frames(2);
  const seenA = await seeDial(kit, 'am'); const seenV = await seeDial(kit, 'vm');
  kit.check(seenA > 38 && seenV < 8, `as found, the picture shows the ammeter at ${seenA.toFixed(1)} of 40 divisions (against the end of its scale) and the voltmeter at ${seenV.toFixed(1)} of 30`);
  await kit.action('read-meters');
  const r1 = await kit.eval((s) => s.rows.at(-1));
  kit.check(r1.stopA === 'high' && /right-hand stop/.test(r1.note) && r1.board === bAm && r1.plug === 'in', `the row written down says plug in, ammeter against the right-hand stop (“${r1.note}”)`);
  await kit.slider('slider', 0.9); await adv(kit, 4); await kit.action('read-meters');
  await kit.option('key', 'open'); await adv(kit, 3); await kit.action('read-meters');
  kit.check((await kit.tableRows()) === 3, 'three lines in the notebook: as found, the slider moved, the plug out');
  kit.check((await kit.status()) === 'decide', 'now the status asks what is wrong with it');

  /* ── A wrong answer is told what does not fit, never what the fault is ─────────────────────── */
  const wrong = await diagnose(kit, 'cellReversed');
  kit.check(wrong.key === 'wrong' && /does not fit/.test(wrong.detail) && !/ammeter across/.test(wrong.detail), `a wrong diagnosis is refused with a row that does not fit: “${wrong.detail.slice(0, 90)}…”`);
  const right = await diagnose(kit, 'ammeterParallel');
  kit.check(right.key === 'right', 'the right one is accepted');
  kit.check(/ammeter across the resistor — ✓ \(2 tries\)/.test((await kit.text('boards')) ?? ''), 'and the list of boards says it took two tries');

  /* ── Mending it through the interface ───────────────────────────────────────────────────────────── */
  await kit.option('key', 'closed'); await kit.slider('slider', 0.5); await adv(kit, 3);
  await off(kit, 'rh.C', 'load.A'); await off(kit, 'am.+', 'load.A'); await off(kit, 'am.-', 'load.B');
  kit.check(/Not yet/.test((await kit.text('bench-test')) ?? ''), 'with the three leads off the board still fails the bench test');
  await wire(kit, 'rh.C', 'am.+'); await wire(kit, 'am.-', 'load.A'); await adv(kit, 4);
  kit.check(/behaves like the circuit of the sheet/.test((await kit.text('bench-test')) ?? ''), 'with the ammeter back in the path the bench test passes every check');
  kit.check((await kit.status()) === 'mended', 'and the bench says so, the moment the last lead is fixed');
  const a2 = await seeDial(kit, 'am'); const v2 = await seeDial(kit, 'vm');
  kit.check(a2 > 12 && a2 < 40 && v2 > 12 && v2 < 28, `and the picture shows sensible readings, ${a2.toFixed(1)} and ${v2.toFixed(1)} divisions`);
  kit.check(/mended/.test((await kit.text('boards')) ?? ''), 'the list of boards marks it mended');

  /* ── A wire round the key: the plug-out test, the slider ──────────────────────────────────────── */
  const bKey = await board(kit, 'keyShorted');
  await kit.option('board', String(bKey)); await adv(kit, 1);
  await kit.action('read-meters'); await kit.slider('slider', 0.9); await adv(kit, 4); await kit.action('read-meters');
  await kit.option('key', 'open'); await adv(kit, 3);
  const aOpen = await seeDial(kit, 'am');
  kit.check(aOpen > 8, `with the plug out the ammeter in the picture still shows ${aOpen.toFixed(1)} divisions`);
  await kit.action('read-meters');
  const k = await diagnose(kit, 'keyShorted');
  kit.check(k.key === 'right', 'a wire round the key, diagnosed from the plug-out reading, is right');
  kit.check(!/fitted another fault/.test((await kit.text('res-flags')) ?? ''), 'and the notebook does not call it a lucky choice');
  kit.check(/diagnosed: the sheet asks for at least three|One board|2 boards diagnosed/.test((await kit.text('res-flags')) ?? ''), 'two boards diagnosed: the notebook says the sheet asks for three');

  /* ── A broken lead, found by swapping leads ─────────────────────────────────────────────────── */
  const bLead = await board(kit, 'openLead');
  await kit.option('board', String(bLead)); await adv(kit, 1); await kit.action('read-meters');
  const z = await kit.eval((s) => s.rows.at(-1));
  kit.check(Math.abs(z.I) < 0.003 && Math.abs(z.V) < 0.15, `a broken lead: both meters at zero with the plug in (${z.I} A, ${z.V} V)`);
  kit.check((await kit.eval((s) => s.leads.length)) === 7, 'and all seven leads are on the board');
  await diagnose(kit, 'openLead');
  const loop = await kit.eval((s) => s.leads.slice(0, 5).map((l) => [l.a, l.b]));
  let swapped = 0;
  for (const [a, b] of loop) { await off(kit, a, b); await wire(kit, a, b); await adv(kit, 3); swapped += 1; if ((await kit.eval((s) => s.phase)) === 'working') break; }
  kit.check((await kit.eval((s) => s.phase)) === 'working' && swapped >= 1 && swapped <= 5, `a new lead in place of the broken one puts the board right (${swapped} swapped)`);

  /* ── The reveal ───────────────────────────────────────────────────────────────────────────────── */
  kit.check(!/What the boards really had/.test((await kit.text('results')) ?? ''), 'the true faults are kept back until asked');
  await kit.action('reveal');
  kit.check(/What the boards really had/.test((await kit.text('results')) ?? '') && /the break was in the lead from/.test((await kit.text('res-truth')) ?? ''), 'asked, it shows what each board had, and which lead was broken');
  kit.check((await kit.text('res-accuracy'))?.includes('100'), 'three boards diagnosed and right, the notebook says 100 %');
}
