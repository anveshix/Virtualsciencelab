/** XII-PHY-B06 on a real driver: focus on the cross, lay the slab on, focus again, dust, focus on the grains, read and record. */
import { focus } from './robot.mjs';

export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('eye', 'centre');
  await kit.eval((s) => { s.setStep(1); for (let k = 0; k < 12 && s.sees().c > 6.5; k += 1) s.move(-1); });
  await kit.eval(focus, 'a'); await kit.option('target', 'a'); await kit.action('read');
  await kit.eval((s) => { s.setStep(1); s.move(1); });
  await kit.action('place'); await kit.eval(focus, 'b'); await kit.option('target', 'b'); await kit.action('read');
  await kit.eval((s) => { s.setStep(1); s.move(1); });
  await kit.action('dust'); await kit.eval(focus, 'c'); await kit.option('target', 'c'); await kit.action('read');
  await kit.action('record');
  const rows = await kit.eval((s) => s.rows);
  kit.check(rows.length === 1 && rows[0].R1 < rows[0].R2 && rows[0].R2 < rows[0].R3, `a set of readings in the right order is recorded (${JSON.stringify(rows[0] && [rows[0].R1, rows[0].R2, rows[0].R3])})`);
  kit.check(Math.abs(rows[0].mu - 1.52) < 0.04, `and it gives μ near 1.52 (${rows[0].mu})`);
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/μ = 1\.5/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth about the glass');
}
