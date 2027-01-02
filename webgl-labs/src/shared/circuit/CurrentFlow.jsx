/**
 * CurrentFlow — what a student cannot see on a real bench: where the current goes, and how much of it. Dots run along
 * every lead, drawn each frame from the solved circuit itself, so a wrong connection shows as it really is.
 */
import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { dotSize, dotsAt, flowSpeed, leadCurrent } from './flow.js';
import { offerReveal, reveal, watchReveal } from '../reveal.js';

const MAX_DOTS = 1200;
const SPACING = 0.11;
const dummy = new THREE.Object3D();
const p = new THREE.Vector3();

export function CurrentFlow({ useStore, defs, curveOf }) {
  useEffect(() => offerReveal('current'), []);
  const on = useSyncExternalStore(watchReveal, () => reveal.state) === 'on';
  const leads = useStore((s) => s.leads);
  const dots = useRef();
  const moved = useRef(new Map());
  const clock = useRef(0);
  const paths = useMemo(() => leads.map((lead, i) => {
    const curve = curveOf(lead, defs, i);
    const length = curve.getLength();
    return { lead, curve, length, n: Math.max(2, Math.floor(length / SPACING)) };
  }), [leads, defs, curveOf]);

  useFrame((_, dt) => {
    const mesh = dots.current;
    if (!mesh) return;
    let used = 0;
    if (on) {
      clock.current += Math.min(dt, 0.1);
      const { sol } = useStore.getState();
      for (const { lead, curve, length, n } of paths) {
        const { dc, ac } = leadCurrent(sol, lead.id);
        const speed = flowSpeed(dc); const swing = flowSpeed(ac);
        if (!speed && !swing) continue;
        const travelled = (moved.current.get(lead.id) ?? 0) + speed * Math.min(dt, 0.1);
        moved.current.set(lead.id, travelled);
        dummy.scale.setScalar(dotSize(Math.max(Math.abs(dc), ac)));
        for (const u of dotsAt(n, travelled + (swing / Math.PI) * Math.sin(Math.PI * clock.current), length)) {
          if (used >= MAX_DOTS) break;
          dummy.position.copy(curve.getPointAt(u, p));
          dummy.updateMatrix();
          mesh.setMatrixAt(used, dummy.matrix); used += 1;
        }
      }
    }
    mesh.count = used;
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={dots} args={[undefined, undefined, MAX_DOTS]} count={0} frustumCulled={false} raycast={() => null} renderOrder={4}>
      <sphereGeometry args={[0.021, 10, 8]} />
      <meshBasicMaterial color="#fff27a" toneMapped={false} />
    </instancedMesh>
  );
}
