/** XI-PHY-ACT-A4 on a real driver. */
export default async function scenario(kit) {
  await kit.action('reset'); await kit.option('surface', 'wood'); await kit.option('mode', 'rolls'); await kit.option('speed', '0');
  await kit.action('weigh');
  await kit.action('add-5'); await kit.action('add-1');
  kit.check(/6\.0 g/.test((await kit.text('r-pan')) ?? ''), 'the pan carries what was put in it');
  await kit.eval((s) => { s.setScrew(-s.hidden.tilt * 180 / Math.PI); s.setPulley(0); s.addWeight(2); s.advance(0.5); });
  await kit.action('tap'); await kit.eval((s) => s.advance(1.5));
  kit.check((await kit.eval((s) => s.x)) > 0, 'tapped, the roller rolls');
  await kit.action('record');
  kit.check((await kit.tableRows()) === 1, 'the weight goes into the table');
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/rolling 0\.00/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the true coefficients');
}
