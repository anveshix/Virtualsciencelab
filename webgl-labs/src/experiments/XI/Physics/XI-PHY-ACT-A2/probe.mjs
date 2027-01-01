/** XI-PHY-ACT-A2 on a real driver. */
import { seeScale } from '../../../../shared/station/eyes.mjs';

export default async function scenario(kit) {
  await kit.action('reset'); await kit.option('speed', '0'); await kit.option('eye', 'centre');
  await kit.option('which', 'knife'); await kit.slider('knife', 52.3);
  const seen = await seeScale(kit, 'rule-lens');
  kit.check(Math.abs(seen - 52.3) < 0.02, `the lens shows the knife edge at ${seen.toFixed(2)} cm`);
  await kit.eval((s) => { s.setHang('none'); s.setKnife(Math.round(s.hidden.cg * 10) / 10); s.advance(8); });
  await kit.action('note-cg');
  kit.check((await kit.eval((s) => s.cgNoted)) !== null, 'the bare rule is balanced and its centre of gravity noted');
  await kit.eval((s) => { s.setHang('both'); s.setKnown(100); s.setUnknownAt(20); const x = (s.hidden.unknownG * (s.cgNoted - 20)) / 100 + s.cgNoted; s.setKnownAt(Math.round(x * 10) / 10); s.advance(8); });
  await kit.action('record');
  kit.check((await kit.tableRows()) === 1, 'the balance goes into the table');
  kit.check((await kit.eval((s) => s.rows[0].level)) === 'level', 'and the rule was level');
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/unknown body had a mass/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the true mass');
}
