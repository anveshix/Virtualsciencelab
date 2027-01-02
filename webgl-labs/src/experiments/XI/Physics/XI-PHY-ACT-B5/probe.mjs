/** XI-PHY-ACT-B5 on a real driver. */
export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('speed', '0'); await kit.option('eye', 'centre'); await kit.option('auto', '60'); await kit.option('stir', 'true');
  for (const surface of ['dullBlack', 'polished']) { await kit.option('surface', surface); await kit.action('begin'); await kit.eval((s) => s.advance(600)); await kit.frames(2); }
  const a = await kit.eval((s) => s.analysis);
  kit.check(a.fair.length === 1 && a.fair[0].factor === 'surface', 'two runs, one thing changed');
  kit.check(/cools 1\.\d+× faster/.test((await kit.text('results')) ?? ''), 'and the notebook says which cools faster and by how much');
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/J\/K losing/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth');
}
