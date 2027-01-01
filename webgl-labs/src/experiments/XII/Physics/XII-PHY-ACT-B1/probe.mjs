/** XII-PHY-ACT-B1 on a real driver: all eight specimens identified from their readings by the careful method, then the lazy shortcuts. */
import { readingsShow, SLOTS } from './engine/specimens.js';
import { ATTEMPTS, WAIT, settled } from './robot.mjs';

export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset');
  const watch = async (sec) => { await kit.eval((s, [t]) => { for (let k = 0; k < t; k += 0.4) s.advance(0.4); }, sec); await kit.frames(1); };
  const one = async (id) => {
    for (const [func, range] of ATTEMPTS) {
      await kit.option('spec', id); await kit.option('func', func); if (func !== 'diode') await kit.option('range', String(range));
      await kit.option('polarity', 'forward'); if (await kit.hasAction('touch')) await kit.action('touch');
      await watch(WAIT[func]); await kit.action('note'); await kit.option('polarity', 'reverse'); await watch(WAIT[func]); await kit.action('note');
      const r = await kit.eval((s) => s.reads); if (r.forward && r.reverse && settled(r.forward, r.reverse)) { await kit.option('identification', readingsShow(r.forward, r.reverse)); await kit.action('record'); await kit.option('polarity', 'forward'); return; }
    }
  };
  for (const id of SLOTS) await one(id);
  const ok = await kit.eval((s) => s.rows.map((r) => r.truth.correct));
  kit.check(ok.length === 8 && ok.every(Boolean), `eight specimens, eight identifications that follow from the readings (${ok.filter(Boolean).length}/${ok.length})`);
  const a = await kit.eval((s) => s.analysis); kit.check(a.kinds === 4 && a.flags.length === 0, 'four kinds found, nothing flagged');
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/resistor|capacitor|diode|LED/.test((await kit.text('results')) ?? ''), 'asked, the bench names every specimen');
}
