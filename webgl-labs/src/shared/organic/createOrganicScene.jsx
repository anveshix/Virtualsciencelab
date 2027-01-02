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
import { spotLooks } from './paper.js';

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

  /** A Bunsen burner to the right of the water bath; a tube held in its flame is lit from below, and the flame is low when nothing is in it. */
  const BURNER = [1.62, -0.42];
  function Burner() {
    const flame = useRef(); const core = useRef();
    useFrame((state) => {
      const hot = useStore.getState().tubes.some((t) => t.bath === 'flame');
      const t = state.clock.elapsedTime;
      const want = hot ? 1 : 0.28;
      if (flame.current) { const k = flame.current.scale.y; flame.current.scale.set(1, k + (want - k) * 0.12 + (hot ? Math.sin(t * 31) * 0.012 : 0), 1); }
      if (core.current) core.current.scale.y = flame.current ? flame.current.scale.y : 1;
    });
    return (
      <group position={[BURNER[0], 0, BURNER[1]]}>
        <mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.13, 0.15, 0.04, 28]} /><meshStandardMaterial color="#3a3f4a" roughness={0.5} metalness={0.4} /></mesh>
        <mesh position={[0, 0.16, 0]}><cylinderGeometry args={[0.028, 0.034, 0.24, 18]} /><meshStandardMaterial color="#8a94a6" roughness={0.35} metalness={0.7} /></mesh>
        <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[0.05, 0.05, 0.05, 18]} /><meshStandardMaterial color="#5b6577" roughness={0.4} metalness={0.6} /></mesh>
        <group position={[0, 0.28, 0]} ref={flame}>
          <mesh position={[0, 0.2, 0]}><coneGeometry args={[0.1, 0.4, 20]} /><meshBasicMaterial color="#ff9a2e" transparent opacity={0.34} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} /></mesh>
          <mesh position={[0, 0.14, 0]}><coneGeometry args={[0.062, 0.28, 18]} /><meshBasicMaterial color="#ffd36b" transparent opacity={0.45} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} /></mesh>
          <mesh ref={core} position={[0, 0.07, 0]}><coneGeometry args={[0.032, 0.14, 16]} /><meshBasicMaterial color="#4aa3ff" transparent opacity={0.9} depthWrite={false} toneMapped={false} /></mesh>
        </group>
      </group>
    );
  }

  /** A strip of filter paper on a small stand: it stands by the bench, or is held in the warm air over the water bath. Each drop of the unknown is a spot whose translucency is what the paper-and-fat state says. */
  const PAPER_HOME = [-1.55, 0.36, 0.5]; const PAPER_HOT = [1.12, 0.98, -0.28];
  const SPOT_AT = [[-0.1, 0.06], [0.04, -0.03], [0.12, 0.07]];
  function FilterPaper() {
    const group = useRef(); const spots = useRef([]);
    const col = useMemo(() => new THREE.Color(), []);
    useFrame(() => {
      const s = useStore.getState();
      const to = s.paperAt === 'hot' ? PAPER_HOT : PAPER_HOME; const g = group.current;
      if (g) { g.position.x += (to[0] - g.position.x) * 0.12; g.position.y += (to[1] - g.position.y) * 0.12; g.position.z += (to[2] - g.position.z) * 0.12; }
      SPOT_AT.forEach((_, i) => {
        const m = spots.current[i]; if (!m) return;
        const sp = s.spots[i];
        if (!sp) { m.visible = false; return; }
        const look = spotLooks(sp);
        m.visible = look.clear > 0.02;
        col.set(look.wet && look.grease < 0.3 ? '#9fb3c8' : '#e8d27a');
        m.material.color.lerp(col, 0.3); m.material.opacity = Math.min(0.92, look.clear);
        m.scale.setScalar(look.wet ? 1 : 0.9);
      });
    });
    return (
      <group>
        <group ref={group} position={PAPER_HOME}>
          <mesh rotation-x={-0.12}><planeGeometry args={[0.42, 0.32]} /><meshStandardMaterial color="#f3efe6" roughness={0.95} side={THREE.DoubleSide} /></mesh>
          {SPOT_AT.map(([x, y], i) => (
            <mesh key={i} ref={(m) => { spots.current[i] = m; }} position={[x, y, 0.004]} rotation-x={-0.12} visible={false}>
              <circleGeometry args={[0.045, 28]} /><meshBasicMaterial color="#e8d27a" transparent opacity={0} depthWrite={false} />
            </mesh>
          ))}
        </group>
        <mesh position={[PAPER_HOME[0], 0.02, PAPER_HOME[2] - 0.02]}><cylinderGeometry args={[0.1, 0.11, 0.03, 20]} /><meshStandardMaterial color="#5b6577" roughness={0.5} metalness={0.4} /></mesh>
        <mesh position={[PAPER_HOME[0], 0.16, PAPER_HOME[2] - 0.02]}><cylinderGeometry args={[0.008, 0.008, 0.3, 10]} /><meshStandardMaterial color="#8a94a6" metalness={0.7} roughness={0.3} /></mesh>
      </group>
    );
  }

  function OrganicBench() {
    return (
      <group>
        <TubeRack store={useStore} cfg={CFG} Extra={Mirror} />
        <Strips />
        <UnknownBottle />
        {CFG.baths.flame ? <Burner /> : null}
        {engine.hasPaper ? <FilterPaper /> : null}
      </group>
    );
  }
  return OrganicBench;
}
