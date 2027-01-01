/** XII-CHE-A03 on a real driver. */
export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('speed', '0');
  for (const agent of ['none', 'soap']) {
    await kit.select('agent', agent); await kit.action('fill'); await kit.action('doshake');
    await kit.eval((s) => s.advance(s.tSep * 1.02)); await kit.action('stop'); await kit.action('droptest');
    await kit.option('called', agent === 'none' ? 'neither' : 'oil-in-water'); await kit.action('record'); await kit.action('newtube');
  }
  const rows = await kit.eval((s) => s.rows);
  kit.check(rows.length === 2 && rows[1].timeS > 8 * rows[0].timeS, `soap holds the emulsion far longer (${rows.map((r) => r.timeS).join(', ')})`);
  kit.check((await kit.eval((s) => s.analysis.parts.length)) === 1, 'and the ratio is worked out against the control');
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/oil-in-water/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth');
}
