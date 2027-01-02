/** XI-PHY-A09 on a real driver: the friction bench driven from the panel, the picture checked against the store. */
export default async function scenario(kit) {
  kit.check((await kit.status()) === 'empty', 'a bare bench asks for weights');
  await kit.action('weigh'); await kit.action('wipe');
  await kit.slider('screw', -(await kit.eval((s) => s.hidden.tilt)) * 180 / Math.PI);
  await kit.slider('pulley', 0);
  kit.check(/centred/.test((await kit.text('r-level')) ?? ''), 'turned level, the spirit level reads centred');
  kit.check(/level/.test((await kit.text('r-thread')) ?? ''), 'the thread runs level with the pulley at the hook');
  await kit.action('add-50'); await kit.action('add-10'); await kit.action('add-5'); await kit.action('add-1');
  kit.check(/66\.0 g/.test((await kit.text('r-pan')) ?? ''), 'the pan carries what was put in it');
  await kit.eval((s) => s.advance(0.6));
  kit.check((await kit.eval((s) => s.motion)) === 'rest', 'nothing moves before the tap');
  await kit.action('tap'); await kit.eval((s) => s.advance(0.8));
  kit.check((await kit.eval((s) => s.motion)) !== 'rest' && (await kit.eval((s) => s.x)) > 0, 'tapped, the block creeps');
  await kit.action('record');
  kit.check((await kit.tableRows()) === 1, 'the weight goes into the table');
  kit.check((await kit.status()) === 'recorded', 'and the status says so');
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/kinetic coefficient/.test((await kit.text('results')) ?? ''), 'asked, the bench tells what the wood really was');
}
