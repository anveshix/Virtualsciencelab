/** XII-PHY-B05 on a real driver: outline, measure A, then pin, look, join, read i, e and δ, and record. */
export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('eye', 'centre'); await kit.action('outline');
  await kit.option('measure', 'A'); await kit.action('read'); await kit.action('record');
  for (const i of [40, 50, 60]) {
    await kit.slider('incidence', i); await kit.action('pinin'); await kit.action('pinout'); await kit.action('join');
    for (const what of ['i', 'e', 'delta']) { await kit.option('measure', what); await kit.action('read'); }
    await kit.action('record');
  }
  kit.check((await kit.tableRows()) === 4, 'an A reading and three deviations are in the notebook');
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/refracting angle is really/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth about the prism');
}
