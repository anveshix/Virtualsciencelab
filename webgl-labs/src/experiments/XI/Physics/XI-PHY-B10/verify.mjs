/** XI-PHY-B10 — resonance tube. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useResonance } from './engine/useResonance.js';
import { column, loudness, resonanceAt, soundSpeed } from './engine/resonance.js';

const v = verifier('XI-PHY-B10');
const get = () => useResonance.getState();
const set = (L) => { get().setCoarse(Math.round(L * 2) / 2); get().setFine(Math.round((L - get().coarse) * 20) / 20); };
/** Hunt for the swell the way a student would: strike, sweep, keep the loudest. */
const hunt = (from, to) => { let best = [0, from]; for (let L = from; L <= to; L += 0.2) { set(L); get().strike(); const x = loudness(get()); if (x > best[0]) best = [x, L]; } set(best[1]); get().strike(); return best[1]; };
get().reset(); get().clearNotebook();
v.close(soundSpeed(27), 347.66, 0.01, 'v = 331.3 + 0.606 t');
v.check(get().record() === null && get().message.key === 'silent', 'nothing is noted in silence');
for (const fork of ['f512', 'f384', 'f320']) {
  get().setFork(fork);
  const L1 = hunt(resonanceAt(get(), 1) - 5, resonanceAt(get(), 1) + 5); get().setResonance('first'); get().record();
  const L2 = hunt(resonanceAt(get(), 2) - 5, resonanceAt(get(), 2) + 5); get().setResonance('second'); get().record();
  v.check(Math.abs(L1 - resonanceAt(get(), 1)) < 0.2 && Math.abs(L2 - resonanceAt(get(), 2)) < 0.2, `${fork}: the loudest places are the resonances (${L1.toFixed(1)}, ${L2.toFixed(1)} cm)`);
}
const a = get().analysis;
v.close(a.v, soundSpeed(27), 2.5, 'speed of sound from the two resonances');
v.close(a.e, get().hidden.e, 0.4, 'end correction');
v.close(a.fit.v, soundSpeed(27), 8, 'L against 1/f gives it too');
v.check(!a.flags.length, `a careful run is not faulted (${a.flags.join(' | ')})`);
set(resonanceAt(get(), 1)); get().strike(); const peak = loudness(get()); set(resonanceAt(get(), 1) + 2); get().strike();
v.check(loudness(get()) < peak * 0.5, 'two centimetres off, the note is far weaker');
get().advance(60); v.check(get().tuning === 'silent', 'the fork dies away');
get().clearNotebook(); get().setFork('f512'); set(resonanceAt(get(), 2)); get().strike(); get().setResonance('first'); get().record();
v.check(get().analysis.flags.some((f) => /wrong resonance/.test(f)), 'a second resonance labelled as the first is caught');
v.check(column(get()) > 40, 'column state is what was set');
v.done();
