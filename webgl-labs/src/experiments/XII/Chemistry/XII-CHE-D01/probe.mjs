/** XII-CHE-D01 on a real driver. */
export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('speed', '0'); await kit.option('bridge', 'in'); await kit.option('medium', 'kno3'); await kit.option('meter', 'digital');
  for (const c of ['1', '0.1', '0.001']) { await kit.option('cathodeConc', c); await kit.eval((s) => s.advance(10)); await kit.frames(2); await kit.action('record'); }
  const shown = Number(/(-?\d+\.\d+)/.exec((await kit.text('voltmeter')) ?? '')?.[1]);
  const last = await kit.eval((s) => s.rows.at(-1));
  kit.check(Math.abs(last.emf - shown) <= 0.002, `the e.m.f. recorded (${last.emf}) is what the meter shows (${shown})`);
  kit.check((await kit.tableRows()) === 3, 'three readings');
  await kit.action('reveal'); await kit.frames(2);
  const text = (await kit.text('results')) ?? '';
  kit.check(/29\.\d mV/.test(text), 'the slope and the truth are shown');
}
