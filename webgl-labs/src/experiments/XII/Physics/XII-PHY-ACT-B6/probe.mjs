/** XII-PHY-ACT-B6 on a real driver: light the candle, darken the room, level the bench, find the sharp picture, read, say what it is, record. */
import { focus } from './robot.mjs';

export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset');
  await kit.action('light'); await kit.option('room', 'dark'); await kit.option('ruler', '0.05');
  await kit.eval((s) => { s.setLensH(-s.hidden.ly); s.setScreenH(-s.hidden.sy); });
  const row = async (u, say) => {
    await kit.slider('u', u); const v = await kit.eval(focus, 'a'); await kit.slider('v', v); await kit.frames(2);
    await kit.option('measure', 'u'); await kit.action('read'); await kit.option('measure', 'v'); await kit.action('read');
    for (const m of ['ho', 'hi']) {
      await kit.option('measure', m);
      await kit.eval((s, a) => { const st = s.sees(); const e = a[0] === 'ho' ? { top: 0.8 + st.flame, base: 0.8 } : st.ends; const len = a[0] === 'ho' ? 4 : 6; s.setCurT(Math.round((e.top / len) * 1000)); s.setCurB(Math.round((e.base / len) * 1000)); }, m);
      await kit.action('read-both');
    }
    await kit.option('kind', say[0]); await kit.option('orient', say[1]); await kit.option('size', say[2]);
    await kit.action('record');
  };
  await row(52, ['real', 'inverted', 'diminished']);
  await row(22, ['real', 'inverted', 'enlarged']);
  await kit.slider('u', 9); await kit.frames(2);
  await kit.option('measure', 'u'); await kit.action('read');
  await kit.option('kind', 'virtual'); await kit.option('orient', 'erect'); await kit.option('size', 'enlarged'); await kit.action('note-virtual');
  const rows = await kit.eval((s) => s.rows);
  kit.check(rows.length === 3 && rows[0].m < rows[1].m && rows[2].virtual, `three readings: the picture grows as the flame nears the focus (${rows.map((r) => r.m ?? 'virtual').join(', ')})`);
  kit.check(rows.slice(0, 2).every((r) => Math.abs(r.f - 14.7) < 1.2), `and f is near 14.7 (${rows.slice(0, 2).map((r) => r.f).join(', ')})`);
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/focal length is really/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth about the glass');
}
