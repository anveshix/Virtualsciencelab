/** The little a station lab's verify.mjs needs: named checks, and the line `tools/verify-all.mjs` looks for. */
export function verifier(name) {
  const ok = []; const bad = [];
  const check = (cond, msg) => { (cond ? ok : bad).push(msg); };
  return {
    check,
    close: (got, want, tol, msg) => check(Math.abs(got - want) <= tol, `${msg} (got ${Number(got.toPrecision?.(5) ?? got)}, want ${Number(want.toPrecision(5))} ± ${tol})`),
    done() {
      console.log(`\n${name} ${bad.length ? 'FAILED' : 'VERIFIED'}\n`);
      ok.forEach((l, i) => console.log(` ${String(i + 1).padStart(2)}. ${l}`));
      bad.forEach((l) => console.log(` ✗ ${l}`));
      console.log(`\n${bad.length ? `${bad.length} checks failed` : `${ok.length} checks passed`}.\n`);
      process.exit(bad.length ? 1 : 0);
    },
  };
}
