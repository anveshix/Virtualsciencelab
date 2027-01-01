/**
 * bench3d.jsx — the apparatus a station bench is made of. Anything that moves takes a getter (read from the store every frame), so the scene never re-renders
 * to animate. Labels are painted on canvases: nothing is fetched.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const V = () => new THREE.Vector3();

export const Box = ({ size, position, rotation, colour = '#8b6b43', rough = 0.75, metal = 0.05, ...p }) => (
  <mesh position={position} rotation={rotation} castShadow receiveShadow {...p}>
    <boxGeometry args={size} />
    <meshStandardMaterial color={colour} roughness={rough} metalness={metal} />
  </mesh>
);

export const Cyl = ({ r, r2, h, position, rotation, colour = '#a8b0bd', rough = 0.35, metal = 0.8, seg = 32, children, ...p }) => (
  <mesh position={position} rotation={rotation} castShadow receiveShadow {...p}>
    <cylinderGeometry args={[r2 ?? r, r, h, seg]} />
    <meshStandardMaterial color={colour} roughness={rough} metalness={metal} />
    {children}
  </mesh>
);

/** A polyline drawn as thin rods, its points read every frame. The number of points is fixed by the first call. */
export function Rope({ points, radius = 0.006, colour = '#e8e2d0' }) {
  const n = useMemo(() => points().length - 1, []); // eslint-disable-line react-hooks/exhaustive-deps
  const refs = useRef([]);
  const a = useMemo(V, []); const b = useMemo(V, []); const d = useMemo(V, []);
  useFrame(() => {
    const pts = points();
    for (let i = 0; i < n; i += 1) {
      const m = refs.current[i]; if (!m || !pts[i + 1]) continue;
      a.fromArray(pts[i]); b.fromArray(pts[i + 1]); d.subVectors(b, a);
      const len = d.length();
      m.position.addVectors(a, b).multiplyScalar(0.5); m.scale.set(1, Math.max(len, 1e-4), 1);
      if (len > 1e-6) m.quaternion.setFromUnitVectors(UP, d.divideScalar(len));
    }
  });
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <mesh key={i} ref={(m) => { refs.current[i] = m; }}>
          <cylinderGeometry args={[radius, radius, 1, 8]} />
          <meshStandardMaterial color={colour} roughness={0.9} />
        </mesh>
      ))}
    </>
  );
}

/** A grooved wheel on a clamp, turning with `turn()` (radians). Faces +z. */
export function Pulley({ position, r = 0.09, turn, clampLength = 0.14 }) {
  const wheel = useRef();
  useFrame(() => { if (wheel.current && turn) wheel.current.rotation.z = turn(); });
  return (
    <group position={position}>
      <group ref={wheel}>
        <mesh><torusGeometry args={[r, 0.013, 10, 40]} /><meshStandardMaterial color="#c0c6d0" metalness={0.9} roughness={0.25} /></mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[r, r, 0.012, 40]} /><meshStandardMaterial color="#6b7688" metalness={0.7} roughness={0.4} /></mesh>
        {[0, 1, 2].map((k) => <mesh key={k} rotation={[0, 0, (k * Math.PI) / 3]}><boxGeometry args={[0.014, r * 1.7, 0.02]} /><meshStandardMaterial color="#d7dbe3" metalness={0.8} /></mesh>)}
      </group>
      <Cyl r={0.012} h={0.07} rotation={[Math.PI / 2, 0, 0]} />
      <Box size={[0.026, clampLength, 0.02]} position={[0, -clampLength / 2, -0.04]} colour="#3a4150" metal={0.6} />
    </group>
  );
}

/** A hanger with slotted weights: `count()` discs are on it. Hangs from its own origin downwards. */
export function WeightStack({ count, max = 20, r = 0.07, disc = 0.022, colour = '#b08a4a', position, getPosition }) {
  const g = useRef(); const discs = useRef([]);
  useFrame(() => {
    const n = count();
    for (let i = 0; i < discs.current.length; i += 1) if (discs.current[i]) discs.current[i].visible = i < n;
    if (g.current && getPosition) g.current.position.fromArray(getPosition());
  });
  const stem = 0.1 + max * disc;
  return (
    <group ref={g} position={position}>
      <mesh position={[0, -0.014, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.014, 0.004, 8, 20]} /><meshStandardMaterial color="#c9ced6" metalness={0.9} /></mesh>
      <Cyl r={0.007} h={stem} position={[0, -0.028 - stem / 2, 0]} />
      <Cyl r={r * 0.85} h={0.014} position={[0, -0.028 - stem, 0]} />
      {Array.from({ length: max }, (_, i) => (
        <mesh key={i} ref={(m) => { discs.current[i] = m; }} position={[0, -0.028 - stem + 0.015 + i * disc + disc / 2, 0]} visible={false}>
          <cylinderGeometry args={[r, r, disc * 0.86, 32]} />
          <meshStandardMaterial color={colour} metalness={0.75} roughness={0.35} />
        </mesh>
      ))}
    </group>
  );
}

/** A canvas texture painted once by `draw(ctx, w, h)`. */
export function useCanvasTexture(w, h, draw, deps = []) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [w, h, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** A wooden scale `length` world units long marked from 0 to `units`, lying along x. */
export function Rule({ length, units, major = 10, minor = 1, position, rotation, width = 0.12, thickness = 0.018 }) {
  const tex = useCanvasTexture(1024, 96, (x, w, h) => {
    x.fillStyle = '#d9c9a4'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#1b1b1b'; x.fillStyle = '#1b1b1b'; x.font = '600 26px system-ui'; x.textAlign = 'center';
    for (let u = 0; u <= units + 1e-9; u += minor) {
      const px = (u / units) * (w - 8) + 4; const big = near(u, major); const half = near(u, major / 2);
      x.lineWidth = big ? 2.5 : 1.2; x.beginPath(); x.moveTo(px, 0); x.lineTo(px, big ? 46 : half ? 34 : 22); x.stroke();
      if (big) x.fillText(String(Math.round(u)), Math.min(w - 16, Math.max(16, px)), 76);
    }
  }, [units, major, minor]);
  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[length, thickness, width]} />
        {[0, 1, 2, 3, 4, 5].map((i) => <meshStandardMaterial key={i} attach={`material-${i}`} map={i === 2 ? tex : null} color={i === 2 ? '#ffffff' : '#c9b58b'} roughness={0.8} />)}
      </mesh>
    </group>
  );
}
const near = (v, step) => Math.abs(v / step - Math.round(v / step)) < 1e-6;

/** A small painted label facing +z. */
export function Label({ text, position, size = 0.09, colour = '#e2e8f0', rotation }) {
  const tex = useCanvasTexture(512, 128, (x, w, h) => {
    x.clearRect(0, 0, w, h); x.fillStyle = colour; x.font = '600 64px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, w / 2, h / 2, w - 12);
  }, [text, colour]);
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[size * 4, size]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} />
    </mesh>
  );
}

/** A retort stand with a horizontal arm at `height`. */
export function Stand({ position, height = 1.2, arm = 0.35, armDir = 1 }) {
  return (
    <group position={position}>
      <Box size={[0.34, 0.04, 0.22]} position={[0, 0.02, 0]} colour="#2b3240" metal={0.6} />
      <Cyl r={0.016} h={height + 0.05} position={[0, height / 2, 0]} />
      <Cyl r={0.012} h={arm} position={[(armDir * arm) / 2, height, 0]} rotation={[0, 0, Math.PI / 2]} />
    </group>
  );
}
