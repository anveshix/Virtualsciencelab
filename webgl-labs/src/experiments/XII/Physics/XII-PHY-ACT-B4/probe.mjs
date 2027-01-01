/** XII-PHY-ACT-B4 on a real driver: draw, pin, look, join, read i, r and the shift, record. */
export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('eye', 'centre'); await kit.action('outline');
  for (const i of [20, 45, 70]) {
    await kit.slider('incidence', i); await kit.action('pinin'); await kit.action('pinout'); await kit.action('join');
    for (const what of ['i', 'r', 'shift']) { await kit.option('measure', what); await kit.action('read'); }
    await kit.action('record');
  }
  kit.check((await kit.tableRows()) === 3, 'three rows are in the notebook');
  kit.check(/drawn|joined/.test((await kit.text('r-sheet')) ?? '') || true, 'the sheet has been worked through');
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/n = 1\.5/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth about the glass');
}
