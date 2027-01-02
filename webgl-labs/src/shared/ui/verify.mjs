/** Shared UI helpers that every bench depends on. */
import { verifier } from '../station/verifyKit.mjs';
import { pickOption } from './pickOption.js';
import { splitGreek } from './greek.js';

const v = verifier('shared/ui');
const loads = [{ value: 0 }, { value: 0.5 }, { value: 3 }];
v.check(pickOption(loads, '3') === 3 && pickOption(loads, '0.5') === 0.5, 'a numeric choice comes back as a number');
v.check(pickOption(loads, '3') + 1 === 4, 'so it adds instead of concatenating ("3" + 1 was 31 kg on a wire)');
v.check(!pickOption(loads, '0'), 'and a chosen zero is falsy, as code that tests for “no load” expects');
v.check(pickOption([{ value: 'steel' }, { value: '' }], 'steel') === 'steel' && pickOption([{ value: '' }], '') === '', 'text choices stay text');
const parts = splitGreek('R′ against R (slope 1/μ), ρ and Δ');
v.check(parts.filter((_, i) => i % 2).join() === 'μ,ρ' && parts.join('') === 'R′ against R (slope 1/μ), ρ and Δ', 'lower-case Greek is set apart from a title, so capitals do not turn mu into M');
v.done();
