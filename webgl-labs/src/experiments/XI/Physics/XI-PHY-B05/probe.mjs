/** XI-PHY-B05 on a real driver: the watch is started and stopped by what the band window shows. */
export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('speed', '0'); await kit.option('eye', 'centre'); await kit.option('liquid', 'castorOil'); await kit.select('ball', 'steel4'); await kit.option('where', 'axis'); await kit.option('prep', 'wet');
  await kit.action('gauge');
  kit.check(/Screw gauge sleeve/.test((await kit.text('gauge')) ?? ''), 'the screw gauge shows sleeve and thimble');
  await kit.action('drop');
  const until = async () => { for (let i = 0; i < 400; i += 1) { const off = await kit.page.evaluate(() => { const c = document.querySelector('[data-probe="band-window"] circle'); return c ? +c.getAttribute('data-off') : null; }); if (off !== null && off >= 0) return true; await kit.eval((s, dt) => s.advance(dt), off !== null && off > -0.5 ? 0.02 : 0.15); await kit.frames(1); } return false; };
  kit.check(await until(), 'the sphere reaches the upper band in the window');
  await kit.action('start');
  kit.check(await until(), 'and then the lower one');
  await kit.action('stop'); await kit.action('record');
  const row = await kit.eval((s) => s.rows.at(-1));
  kit.check(Math.abs(row.eta - 0.985) < 0.12, `viscosity from the timed fall: ${row.eta} Pa·s in ${row.time} s`);
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/viscosity of/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth');
}
