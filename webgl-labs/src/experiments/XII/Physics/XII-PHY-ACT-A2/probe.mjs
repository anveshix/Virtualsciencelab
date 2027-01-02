/** XII-PHY-ACT-A2 on a real driver: dial, touch, read; the AC trap; the lamp in line; continuity; a blown fuse, and what the notebook says. */
export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset');
  const take = async (target, func, range, jack = 'VΩ', connection = 'parallel') => {
    await kit.select('target', target); await kit.option('func', func); if (range !== null) await kit.option('range', String(range));
    await kit.option('jack', jack); await kit.option('connection', connection); await kit.action('touch'); await kit.frames(3); await kit.action('record'); await kit.action('lift');
  };
  await take('resistor', 'ohm', 1); await take('battery', 'vdc', 0); await take('supplyAc', 'vac', 1); await take('supplyAc', 'vdc', 1);
  await take('lampCircuit', 'aac', 1, 'A', 'series'); await take('goodWire', 'cont', null); await take('brokenWire', 'cont', null);
  const rows = await kit.eval((s) => s.rows.map((r) => [r.truth.valid, r.reading]));
  kit.check(rows.length === 7 && rows.filter((r) => r[0]).length === 6 && !rows[3][0], `seven readings, the V⎓ on the AC supply the only invalid one (${rows.map((r) => r[1]).join(' | ')})`);
  await kit.select('target', 'supplyAc'); await kit.option('func', 'aac'); await kit.option('jack', 'A'); await kit.action('touch'); await kit.frames(2);
  kit.check((await kit.eval((s) => s.fuse)) === 'blown', 'a current range across a supply blows the fuse');
  await kit.action('lift'); await kit.action('replace-fuse'); await kit.action('reveal'); await kit.frames(2);
  kit.check(/really|breaks? inside|own errors/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth about the meter and the test points');
}
