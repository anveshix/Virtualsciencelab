/** XII-CHE-B01 on a real driver: run the clock, stop it when the change is seen, and record. */
export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('speed', '0');
  await kit.action('start');
  let seen = null;
  for (let i = 0; i < 90 && seen === null; i += 1) { await kit.eval((s) => s.advance(1)); seen = await kit.eval((s) => s.vanishedAt); }
  await kit.frames(3);
  kit.check(/visibility 0\.0[0-2]/.test((await kit.text('topview')) ?? ''), 'the change can be seen on the bench');
  await kit.action('stop'); await kit.action('record');
  const row = await kit.eval((s) => s.rows.at(-1));
  kit.check(row && Math.abs(row.time - seen) <= 1, `the time recorded (${row?.time} s) is when it happened (${Number(seen).toFixed(1)} s)`);
  kit.check((await kit.tableRows()) === 1, 'one row in the notebook');
  await kit.action('wash'); await kit.action('reveal'); await kit.frames(2);
  kit.check(/activation energy/i.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth');
}
