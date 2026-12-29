/**
 * The scene of an organic-tests lab: the shared tube rack — six tubes, the shelf of dropper bottles with the unknown among them, the ice bath and the hot plate — with the
 * numbered bottle of the unknown on the bench, strips of litmus, and, on a tube where silver has plated out, a mirror on the glass. Two liquids that do not mix are drawn by the
 * liquid shader as two bands of the same column (TubeRack gives it `obs.layer`); nothing here decides what is in a tube.
 */
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { TubeRack } from '../tubes/TubeRack.jsx';
import { GlassMaterial } from '../three/Glass.jsx';
import { testTubeProfile, heightAtVolume } from '../three/profiles.js';

const TUBE = testTubeProfile({ r: 0.085, h: 1.0 });
const TUBE_Z = 0.16;
const STRIPS = [-1.05, 0, 0.82];

function useNumberTexture(text, bg = '#f8fafc', fg = '#0b1220') {
  return useMemo(() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    if (g) { g.fillStyle = bg; g.fillRect(0, 0, 128, 128); g.fillStyle = fg; g.font = '700 84px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 70); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }, [text, bg, fg]);
}

export function createOrganicScene({ useStore, engine }) {
  const { CFG } = engine;
  const N = CFG.tubes.length;
  const PITCH = 0.28;
  const tubeX = (i) => (i - (N - 1) / 2) * PITCH;

  /** The silver on the glass of a tube: a thin bright skin on the wall, as high as the liquid, as thick as the mass of silver says. */
  function Mirror({ index }) {
    const mesh = useRef();
    useFrame(() => {
      const t = useStore.getState().tubes[index]; const m = mesh.current;
      if (!m || !t) return;
      const mirror = t.obs.mirror;
      m.visible = Boolean(mirror);
      if (mirror) {
        const h = Math.max(0.08, Math.min(0.85, heightAtVolume(TUBE, t.obs.totalMl) - 0.1));
        m.scale.set(1, h, 1); m.position.y = 0.1 + h / 2;
        m.material.opacity = Math.min(0.95, 0.25 + mirror.mg / 5);
      }
    });
    return (
      <mesh ref={mesh} visible={false}>
        <cylinderGeometry args={[0.0846, 0.0846, 1, 28, 1, true]} />
        <meshStandardMaterial color="#f2f5fa" metalness={0.45} roughness={0.16} transparent opacity={0.9} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
    );
  }

  function UnknownBottle() {
    const bottle = useStore((s) => s.ctx.bottle);
    const map = useNumberTexture(String(bottle));
    return (
      <group position={[1.05, 0, 0.84]}>
        <mesh position={[0, 0.16, 0]}><cylinderGeometry args={[0.1, 0.1, 0.32, 24]} /><meshStandardMaterial color="#6b3d1a" roughness={0.2} transparent opacity={0.88} /></mesh>
        <mesh position={[0, 0.18, 0]}><cylinderGeometry args={[0.088, 0.088, 0.2, 20]} /><meshStandardMaterial color="#d9c9a3" roughness={0.3} transparent opacity={0.55} /></mesh>
        <mesh position={[0, 0.355, 0]}><cylinderGeometry args={[0.032, 0.1, 0.06, 20]} /><meshStandardMaterial color="#6b3d1a" roughness={0.2} transparent opacity={0.88} /></mesh>
        <mesh position={[0, 0.41, 0]}><cylinderGeometry args={[0.036, 0.036, 0.05, 16]} /><meshStandardMaterial color="#1b2536" roughness={0.5} /></mesh>
        <mesh position={[0, 0.17, 0.101]}><planeGeometry args={[0.13, 0.13]} /><meshBasicMaterial map={map} toneMapped={false} /></mesh>
      </group>
    );
  }

  /** Two strips of litmus in a beaker; the one that was dipped goes to its tube and takes the colour it was given. */
  function Strips() {
    const red = useRef(); const blue = useRef();
    const col = useMemo(() => new THREE.Color(), []);
    useFrame(() => {
      const s = useStore.getState();
      for (const [ref, kind, home] of [[red, 'red', -0.09], [blue, 'blue', 0.09]]) {
        const g = ref.current; if (!g) continue;
        const age = s.paper ? s.elapsed - s.paper.at : 99;
        const held = s.paper && s.paper.kind === kind && age >= 0 && age < 8;
        const tx = held ? tubeX(Math.max(0, s.tubes.findIndex((t) => t.id === s.paper.tube))) : STRIPS[0] + home;
        const ty = held ? 0.78 : 0.3; const tz = held ? TUBE_Z : STRIPS[2];
        g.position.x += (tx - g.position.x) * 0.15; g.position.y += (ty - g.position.y) * 0.15; g.position.z += (tz - g.position.z) * 0.15;
        const base = kind === 'red' ? '#d83850' : '#3a52c8';
        col.set(held ? s.paper.hex : base);
        g.children[0].material.color.lerp(col, 0.2);
      }
    });
    return (
      <group>
        <group ref={red} position={[STRIPS[0] - 0.09, 0.3, STRIPS[2]]}><mesh><boxGeometry args={[0.035, 0.38, 0.006]} /><meshStandardMaterial color="#d83850" roughness={0.9} /></mesh></group>
        <group ref={blue} position={[STRIPS[0] + 0.09, 0.3, STRIPS[2]]}><mesh><boxGeometry args={[0.035, 0.38, 0.006]} /><meshStandardMaterial color="#3a52c8" roughness={0.9} /></mesh></group>
        <mesh position={[STRIPS[0], 0.08, STRIPS[2]]}><cylinderGeometry args={[0.11, 0.1, 0.16, 20, 1, true]} /><GlassMaterial thickness={0.04} /></mesh>
      </group>
    );
  }

  function OrganicBench() {
    return (
      <group>
        <TubeRack store={useStore} cfg={CFG} Extra={Mirror} />
        <Strips />
        <UnknownBottle />
      </group>
    );
  }
  return OrganicBench;
}
