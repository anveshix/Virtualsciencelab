import { DmmLens } from './DmmLens.jsx';

/** The multimeter's face as an instrument of a spec: `custom` with this component. */
export function DmmPanel({ useStore }) {
  const text = useStore((s) => s.shown.text); const unit = useStore((s) => s.shown.unit); const beep = useStore((s) => s.shown.beep);
  const func = useStore((s) => s.func); const range = useStore((s) => s.range); const jack = useStore((s) => s.jack); const probes = useStore((s) => s.probes);
  return <DmmLens view={{ text, unit, func, range, jack, beep, touching: probes === 'touching' }} />;
}
