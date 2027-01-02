/** XII-PHY-ACT-B3 on a real driver: a blacked-out room, the lamp on, the mark at the centre of the bulb, eight distances each left to settle, and the fit. */
import { WAIT, rangeFor } from './robot.mjs';

export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset');
  const wait = async (sec) => { await kit.eval((s, [t]) => s.advance(t), sec); await kit.frames(1); };
  await kit.option('room', 'dark'); await kit.option('ref', 'centre'); await kit.option('func', 'ohm'); await kit.action('touch'); await kit.action('lamp-switch');
  for (const d of [12, 16, 22, 30, 45, 65, 90, 120]) {
    await kit.slider('distance', d); await wait(WAIT);
    const R = await kit.eval((s) => s.Rcell); await kit.option('range', String(rangeFor(R * 1.05))); await wait(1.6); await kit.action('record');
  }
  const a = await kit.eval((s) => ({ g: s.analysis.gamma, t: s.hidden.cells[s.cell].gamma, used: s.analysis.used, flags: s.analysis.flags.length, series: s.analysis.series.length }));
  kit.check(a.used === 8 && Math.abs(a.g / a.t - 1) < 0.08, `eight readings fit γ = ${a.g?.toFixed(3)} for ${a.t.toFixed(3)}`);
  kit.check(a.series === 1 && a.flags === 0, 'the graph has its line and the notebook nothing to flag');
  await kit.action('lamp-switch'); await kit.option('room', 'lit'); await wait(60); await kit.option('range', '2');
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/γ = 0\./.test((await kit.text('results')) ?? ''), 'asked, the bench tells the cell’s true γ');
}
