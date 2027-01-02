import { makeSpec } from '../../../../shared/pinbench/makeSpec.jsx';
import { useLab } from './engine/usePrism.js';

export const spec = makeSpec({ code: 'XII-PHY-B05', kind: 'prism', title: 'Minimum deviation', subtitle: 'μ = sin((A + δm)/2) / sin(A/2)', store: useLab });
