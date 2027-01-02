/** XI-PHY-B04 on a real driver: the cross-wire is set on what the microscope shows. */
export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('speed', '0'); await kit.option('eye', 'centre'); await kit.option('liquid', 'water'); await kit.option('grease', 'clean');
  await kit.option('tube', 't3'); await kit.action('wet'); await kit.eval((s) => s.advance(4)); await kit.action('bore');
  const put = async (z) => { const c = Math.round(Math.floor(z * 20) / 20 * 100) / 100; await kit.slider('coarse', c); await kit.slider('fine', Math.round((z - c) * 1000) / 1000); await kit.frames(2); };
  const aim = async (attr) => {
    for (let i = 0; i < 3; i += 1) {
      const offset = await kit.page.evaluate((a) => { const e = document.querySelector(`[data-probe="field"] [${a}]`); return e ? 130 - +e.getAttribute(a) : null; }, attr);
      if (offset === null) return false;
      const at = await kit.eval((s) => s.coarse + s.fine); await put(at + offset / (110 / 0.12));
    }
    return true;
  };
  const guess = await kit.eval((s) => s.hidden.surface + s.h);
  await put(Math.round((guess - 0.04) * 1000) / 1000);
  kit.check(await aim('data-meniscus'), 'the meniscus is found in the field');
  await kit.action('meniscus');
  await put(Math.round((await kit.eval((s) => s.hidden.surface) + 0.03) * 1000) / 1000);
  kit.check(await aim('data-pointer'), 'and so is the pointer tip');
  await kit.action('surface'); await kit.action('record');
  const row = await kit.eval((s) => s.rows.at(-1));
  kit.check((await kit.tableRows()) === 1 && Math.abs(row.T - 72.7) < 2.5, `the surface tension from the microscope readings is ${row.T} mN/m`);
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/surface tension of/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth');
}
