import { makeSpec } from '../../../../shared/pinbench/makeSpec.jsx';
import { useLab } from './engine/useSlab.js';

export const spec = makeSpec({ code: 'XII-PHY-ACT-B4', kind: 'slab', title: 'Lateral deviation', subtitle: 'd = t sin(i − r) / cos r', store: useLab });
