/**
 * Where a Chromium that Playwright can drive lives on this machine.
 *
 * Every browser audit used to hard-code one revision (`/opt/pw-browsers/chromium-1194/…`), so the day the image shipped a
 * different revision all of them died at launch with "Executable doesn't exist" — before checking anything. Resolution order:
 * VLAB_CHROME, then CHROME_PATH (set by the session hook), then the newest revision under /opt/pw-browsers, then the stable
 * `chromium` link there. `undefined` means "let Playwright use the browser it installed itself".
 */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export function findChrome(env = process.env) {
  for (const key of ['VLAB_CHROME', 'CHROME_PATH']) if (env[key] && existsSync(env[key])) return env[key];
  const base = '/opt/pw-browsers';
  if (!existsSync(base)) return undefined;
  const revisions = readdirSync(base)
    .filter((d) => /^chromium-\d+$/.test(d))
    .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
  for (const d of revisions) {
    for (const sub of ['chrome-linux64/chrome', 'chrome-linux/chrome']) {
      const p = join(base, d, sub);
      if (existsSync(p)) return p;
    }
  }
  const stable = join(base, 'chromium');
  return existsSync(stable) ? stable : undefined;
}
