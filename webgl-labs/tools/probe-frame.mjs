/**
 * probe-frame.mjs — can the student see the bench? For every 3D lab: on a wide screen the apparatus stands clear of the side
 * panels; on a phone the panels sit under the bench, not on it, and the whole apparatus shows; no button's label spills out of its button.
 *
 *   node tools/probe-frame.mjs [codes or prefixes]
 */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, launch, startApp, openLab } from './probe-kit.mjs';

/** How far (in half-screen units) the apparatus may still reach under a panel once the view has stepped back as far as it will. */
const TOLERANCE = 0.08;

const EXP = join(ROOT, 'src', 'experiments');
const wanted = process.argv.slice(2);
const codes = readdirSync(EXP).flatMap((cls) => readdirSync(join(EXP, cls)).flatMap((sub) => readdirSync(join(EXP, cls, sub)).filter((c) => existsSync(join(EXP, cls, sub, c, 'meta.js')))))
  .filter((c) => !wanted.length || wanted.some((w) => c.startsWith(w)))
  .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
if (!codes.length) { console.error(`no lab matches ${wanted.join(' ')}`); process.exit(1); }

const onCanvas = (page) => page.evaluate(() => {
  const r = document.querySelector('.bench-view canvas').getBoundingClientRect();
  return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.tagName === 'CANVAS';
});

const app = await startApp();
const browser = await launch();
const failed = [];
try {
  for (const code of codes) {
    const bad = [];
    let note = '';
    try {
      const kit = await openLab({ url: app.url, code, browser, width: 1280, height: 800 });
      const { page } = kit;
      await page.waitForFunction(() => window.__view?.().frames > 21, null, { timeout: 60000 });
      const v = await page.evaluate(() => window.__view());
      const over = Math.max(v.free.l - v.content.l, v.content.r - v.free.r, v.content.t - v.free.t, 0);
      note = `zoom ${v.zoom.toFixed(2)}, over by ${over.toFixed(2)}`;
      /* Nothing hides the bottom edge, but what runs off it is just as unseen. */
      if (-1 - v.content.b > TOLERANCE) bad.push(`at 1280 px the apparatus runs off the bottom (y ${v.content.b.toFixed(2)}; the view ends at -1)`);
      if (over > TOLERANCE) {
        bad.push(`at 1280 px the apparatus reaches under the panels (x ${v.content.l.toFixed(2)}…${v.content.r.toFixed(2)}, top ${v.content.t.toFixed(2)}; clear is ±${v.free.r.toFixed(2)}, top ${v.free.t.toFixed(2)})`);
        for (const m of await page.evaluate(() => window.__widest())) bad.push(`  x ${m.l.toFixed(2)}…${m.r.toFixed(2)}, top ${m.t.toFixed(2)}  ${m.what}`);
      }
      if (!(await onCanvas(page))) bad.push('at 1280 px something covers the middle of the bench');
      const titleEnds = await page.evaluate(() => Math.max(0, ...[...document.querySelectorAll('header')].filter((h) => h.offsetParent).map((h) => h.getBoundingClientRect().bottom)));
      if (titleEnds > ((1 - v.free.t) / 2) * 800 + 2) bad.push(`at 1280 px the title reaches ${Math.round(titleEnds)} px down, over the top of the apparatus`);
      const spilled = await page.evaluate(() => [...document.querySelectorAll('.bench-hud button')].filter((b) => b.clientWidth && b.scrollWidth > b.clientWidth + 2).map((b) => b.textContent.trim()));
      if (spilled.length) bad.push(`labels wider than their buttons: ${spilled.slice(0, 4).join(', ')}`);

      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(600);
      await page.waitForFunction(() => window.__view?.().free.r === 1 && window.__view().frames > 21, null, { timeout: 60000 });
      const { content: c } = await page.evaluate(() => window.__view());
      const cut = Math.max(-1 - c.l, c.r - 1, -1 - c.b, c.t - 1, 0);
      if (cut > TOLERANCE) bad.push(`on a phone the apparatus is cropped (x ${c.l.toFixed(2)}…${c.r.toFixed(2)}, y ${c.b.toFixed(2)}…${c.t.toFixed(2)}; the bench view is ±1)`);
      const m = await page.evaluate(() => ({
        view: document.querySelector('.bench-view canvas').getBoundingClientRect().toJSON(),
        hudTop: document.querySelector('.bench-hud').getBoundingClientRect().top,
      }));
      if (m.view.height < 230 || m.hudTop < m.view.bottom - 1) bad.push(`on a phone the panels cover the bench (bench ${Math.round(m.view.height)} px tall, panels start at ${Math.round(m.hudTop)})`);
      if (!(await onCanvas(page))) bad.push('on a phone something covers the middle of the bench');
      if (kit.noise.length) bad.push(`console: ${kit.noise[0].slice(0, 160)}`);
      await kit.close();
    } catch (e) { bad.push(String(e.message).split('\n')[0]); }
    console.log(`${bad.length ? 'FAIL' : ' ok '}  ${code}  ${note}`);
    for (const b of bad) console.log(`        ${b}`);
    if (bad.length) failed.push(code);
  }
} finally {
  await browser.close();
  app.stop();
}
console.log(failed.length ? `\n${failed.length} of ${codes.length} benches cannot be seen properly: ${failed.join(' ')}` : `\nFRAMES VERIFIED — ${codes.length} bench(es).`);
process.exit(failed.length ? 1 : 0);
