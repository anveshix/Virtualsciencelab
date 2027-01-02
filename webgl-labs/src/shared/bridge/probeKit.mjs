/**
 * probeKit.mjs — what a student does at any bridge bench of the kit, through the real interface in a real GL context (for the labs' scenario probes): fix leads by clicking the
 * binding posts or by choosing their ends, press the jockey for an instant and read the needle from the PICTURE, and find the null by halving the step.
 */
import { seeDial } from '../circuit/eyes.mjs';

/* kit.eval hands the function its extra arguments as an ARRAY */
export const adv = (kit, sec) => kit.eval((s, a) => s.advance(a[0]), sec);
export const num = (t, re) => { const m = re.exec(t ?? ''); return m ? Number(m[1]) : NaN; };

/** Click a binding post where it is drawn in the 3D scene; says so if something else is on top of it. */
export async function clickPost(kit, name) {
  const at = await kit.page.evaluate((n) => window.__circuitScreen(n), name);
  const hit = await kit.page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, at);
  if (hit !== 'CANVAS') kit.check(false, `the post ${name} is drawn at (${at.map(Math.round)}) but ${hit} is on top of it`);
  await kit.page.mouse.click(at[0], at[1]); await kit.frames(2);
}

/** Fix leads by choosing their two ends in the lists. */
export async function wire(kit, leads) { for (const [a, b] of leads) { await kit.select('wire-from', a); await kit.select('wire-to', b); await kit.action('connect'); } }

/** Press the jockey for an instant at `cm`, let the needle settle, and say where it is, from the picture, relative to where it rests. */
export async function look(kit, cm, rest) {
  await kit.option('jockey-press', 'up'); await kit.slider('jockey', cm); await kit.option('jockey-press', 'down'); await adv(kit, 2.5);
  const g = await seeDial(kit, 'g'); await kit.option('jockey-press', 'up');
  return g - rest;
}

/**
 * Find the null from the picture, as a student does: halve the step with the protective resistance in, then take it out and finish by the needle. Leaves the jockey pressed at the
 * null, the needle settled, and returns where it stands in cm.
 */
export async function findNullByEye(kit, rest) {
  await kit.option('prot', 'in');
  let lo = 5; let hi = 95; let x = 50;
  for (let i = 0; i < 7; i += 1) { const d = await look(kit, x, rest); if (d > 0) hi = x; else lo = x; x = Math.round(((lo + hi) / 2) * 2) / 2; }
  await kit.option('prot', 'out');
  for (let i = 0; i < 4; i += 1) { const d = await look(kit, x, rest); if (Math.abs(d) < 0.4) break; if (d > 0) hi = x; else lo = x; x = Math.round(((lo + hi) / 2) * 2) / 2; }
  /* the last millimetres with the 1 mm buttons, by what the needle says (its slope, learnt from the last two looks) */
  await kit.option('jockey-press', 'up'); await kit.slider('jockey', x);
  let pos = x; let prev = null;
  for (let k = 0; k < 6; k += 1) {
    await kit.option('jockey-press', 'down'); await adv(kit, 3); const d = (await seeDial(kit, 'g')) - rest;
    if (Math.abs(d) < 0.4) break;
    const slope = prev && Math.abs(pos - prev.x) > 0.05 ? (d - prev.d) / (pos - prev.x) : 3;               // divisions a centimetre
    prev = { x: pos, d };
    const step = Math.max(-2, Math.min(2, -d / (slope > 0.5 ? slope : 3)));
    await kit.option('jockey-press', 'up');
    const n = Math.max(1, Math.round(Math.abs(step) / 0.1));
    for (let i = 0; i < n; i += 1) await kit.action(step > 0 ? 'nudge-r01' : 'nudge-l01');
    pos += Math.sign(step) * n * 0.1;
  }
  await kit.option('jockey-press', 'down'); await adv(kit, 3);
  return pos;
}
