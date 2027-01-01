/** XI-PHY-ACT-A1 on a real driver: the divisions counted off the picture are the ones recorded. */
export default async function scenario(kit) {
  await kit.action('reset'); await kit.option('eye', 'centre'); await kit.option('lc', 'lc02'); await kit.option('point', 'sharp'); await kit.option('flat', 'flat'); await kit.option('start', 'zero');
  await kit.select('object', 'pencil'); await kit.action('rule'); await kit.frames(2);
  const seen = await kit.page.evaluate(() => {
    const svg = document.querySelector('[data-probe="paper-lens"]'); const end = svg.querySelector('[data-end]'); const ex = +end.getAttribute('width');
    let best = null;
    for (const g of svg.querySelectorAll('g[data-i]')) { const x = +g.querySelector('line').getAttribute('x1'); if (!best || Math.abs(x - ex) < best.d) best = { i: +g.dataset.i, d: Math.abs(x - ex) }; }
    return best.i;
  });
  await kit.action('record');
  const rec = await kit.eval((s) => s.rows.at(-1).divisions);
  kit.check(seen === rec, `counting the marks in the picture gives ${seen} divisions, as recorded (${rec})`);
  kit.check((await kit.tableRows()) === 1, 'the length goes into the table');
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/long\./.test((await kit.text('results')) ?? ''), 'asked, the bench tells the true length');
}
