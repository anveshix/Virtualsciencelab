/**
 * The XII-CHE-F02 bench: a balance with its boat and watch glass, three jars of solid, a hot plate that carries either the reaction beaker (directly) or a beaker of
 * boiling water with the china dish on its rim, two small beakers of made-up solutions, the bottles of peroxide and oxalic acid, a thermometer in whatever is being
 * heated, a glass rod, a Buchner funnel. It draws the store and nothing else: the liquid is at the level and colour the solver says, the yellow precipitate hangs and
 * settles as the engine says it does, the froth rises with the oxygen, the crystals are as many and as big as the crystalliser says and lie on the bowl where they
 * fell, and the bath boils when it boils.
 */
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Vessel } from '../../../../../shared/three/Vessel.jsx';
import { Thermometer } from '../../../../../shared/three/Thermometer.jsx';
import { setLiquid } from '../../../../../shared/three/LiquidMaterial.jsx';
import { cylinderProfile, conicalFlaskProfile, heightAtVolume, outerProfile } from '../../../../../shared/three/profiles.js';
import { sceneAbsorption } from '../../../../../shared/chem/spectra.js';
import { PrepBalance } from '../../../../../shared/prep/PrepBalance.jsx';
import { mulberry32 } from '../../../../../shared/numerics.js';
import { useFerriBench } from '../engine/useFerriBench.js';

/* Units: 1 = 10 cm. A 100 mL beaker, a 12 cm china dish, a 250 mL beaker of water under it. */
const DISH = [[0, 0], [0.22, 0.0], [0.42, 0.06], [0.56, 0.17], [0.6, 0.27]].map(([r, y]) => [r * 0.88, y * 0.88]);
const BATH_R = 0.48; const BATH_H = 0.8; const BATH_Y = 0.05; const RIM_Y = BATH_Y + BATH_H;
const BATH = cylinderProfile({ r: BATH_R, h: BATH_H });
const RXN_R = 0.27; const RXN_H = 0.72;
const RXN = cylinderProfile({ r: RXN_R, h: RXN_H });
const SMALL = cylinderProfile({ r: 0.17, h: 0.45 });
const FLASK = conicalFlaskProfile({ rBase: 0.34, rNeck: 0.08, hCone: 0.5, hNeck: 0.22 });
const CLEAR = sceneAbsorption([0.82, 0.92, 0.97], 1);
const PLATE = { x: 0.7, z: -0.25 };
const RXN_ON = { x: PLATE.x, y: 0.052, z: PLATE.z };
const RXN_PARK = { x: 0.82, y: 0.0, z: 0.95 };
/* The dish stands on its foot: its outer base is one wall-thickness below the bowl's own floor. */
const DISH_PARK = { x: 0.75, y: 0.024, z: 0.85 };
const DISH_ICE = { x: DISH_PARK.x, y: 0.12, z: DISH_PARK.z };
const BAL = { x: -0.78, z: 0.1, s: 0.78 };
const MAX_CRYSTALS = 560;
const SMALL_AT = { oxA: { x: 0.02, z: 0.95 }, kox: { x: 0.36, z: 0.95 } };

const lathe = (pts) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), 56);
/** Height of the inside of the bowl at radius r, and the radius at which it reaches height y. */
const bowlY = (r) => {
  for (let i = 1; i < DISH.length; i += 1) if (r <= DISH[i][0]) return DISH[i - 1][1] + ((r - DISH[i - 1][0]) / (DISH[i][0] - DISH[i - 1][0])) * (DISH[i][1] - DISH[i - 1][1]);
  return DISH[DISH.length - 1][1];
};
const bowlR = (y) => {
  for (let i = 1; i < DISH.length; i += 1) if (y <= DISH[i][1]) { const dy = DISH[i][1] - DISH[i - 1][1]; return dy < 1e-9 ? DISH[i][0] : DISH[i - 1][0] + ((y - DISH[i - 1][1]) / dy) * (DISH[i][0] - DISH[i - 1][0]); }
  return DISH[DISH.length - 1][0];
};
/** Rests on the beaker's rim: the bowl's outer surface meets the glass at the beaker's radius. */
const DISH_ON = { x: PLATE.x, y: RIM_Y - (bowlY(BATH_R) - 0.022) + 0.004, z: PLATE.z };
const JARS = { mohr: { x: -1.15, hex: '#bcd8cf', cap: '#2f6f5e' }, oxA: { x: -0.78, hex: '#f4f4f0', cap: '#b5493f' }, kox: { x: -0.41, hex: '#f1f2ee', cap: '#3b5bdb' } };
const jarHex = (id) => JARS[id]?.hex ?? '#e8e8e4';
const productHex = (s) => s.world.cake?.hex ?? '#2e9e57';
const ICE = Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * Math.PI * 2; return { x: Math.cos(a) * 0.7, z: Math.sin(a) * 0.7, r: 0.4 + (0.5 * ((i * 37) % 7)) / 7 }; });

function Jar({ x, z, hex, cap, selected }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.17, 0.17, 0.4, 28]} /><meshStandardMaterial color="#d9e6f2" transparent opacity={0.35} roughness={0.1} /></mesh>
      <mesh position={[0, 0.14, 0]}><cylinderGeometry args={[0.155, 0.155, 0.27, 24]} /><meshStandardMaterial color={hex} roughness={0.8} /></mesh>
      <mesh position={[0, 0.42, 0]}><cylinderGeometry args={[0.16, 0.16, 0.05, 24]} /><meshStandardMaterial color={cap} roughness={0.6} /></mesh>
      {selected ? <mesh rotation-x={-Math.PI / 2} position={[0, 0.004, 0]}><ringGeometry args={[0.22, 0.25, 36]} /><meshBasicMaterial color="#38bdf8" transparent opacity={0.85} /></mesh> : null}
    </group>
  );
}

function ReagentJars({ useStore }) {
  const reagent = useStore((s) => s.reagent); const stage = useStore((s) => s.stage);
  return (
    <group visible={stage === 'weighing'}>
      {Object.entries(JARS).map(([id, j]) => <Jar key={id} x={j.x} z={-0.66} hex={j.hex} cap={j.cap} selected={reagent === id} />)}
    </group>
  );
}

/** The two bottles on the back of the bench: brown for the peroxide, clear for the saturated oxalic acid. */
function Bottles({ useStore }) {
  const stage = useStore((s) => s.stage);
  return (
    <group visible={stage === 'beaker'}>
      <group position={[0.36, 0, -1.0]}>
        <mesh position={[0, 0.21, 0]}><cylinderGeometry args={[0.14, 0.15, 0.42, 24]} /><meshStandardMaterial color="#5a3216" transparent opacity={0.88} roughness={0.15} /></mesh>
        <mesh position={[0, 0.46, 0]}><cylinderGeometry args={[0.045, 0.06, 0.1, 16]} /><meshStandardMaterial color="#f4f1ea" roughness={0.6} /></mesh>
        <mesh position={[0, 0.2, 0.146]}><planeGeometry args={[0.16, 0.2]} /><meshStandardMaterial color="#f7f7f2" roughness={0.9} /></mesh>
      </group>
      <group position={[0.82, 0, -1.02]}>
        <mesh position={[0, 0.21, 0]}><cylinderGeometry args={[0.14, 0.15, 0.42, 24]} /><meshStandardMaterial color="#dbe9f6" transparent opacity={0.4} roughness={0.1} /></mesh>
        <mesh position={[0, 0.46, 0]}><cylinderGeometry args={[0.045, 0.06, 0.1, 16]} /><meshStandardMaterial color="#1f2a3c" roughness={0.6} /></mesh>
        <mesh position={[0, 0.2, 0.146]}><planeGeometry args={[0.16, 0.2]} /><meshStandardMaterial color="#e8c9a8" roughness={0.9} /></mesh>
      </group>
    </group>
  );
}

/** A small beaker of one of the two made-up solutions (or its solid, before the water goes on). */
function SmallBeaker({ useStore, which }) {
  const liq = useRef(); const solid = useRef(); const root = useRef();
  useFrame((state) => {
    const s = useStore.getState();
    const bot = s.beaker ? s.beaker.bottles[which] : null;
    const have = s.loaded[which] > 0;
    if (root.current) root.current.visible = (s.stage === 'weighing' && have) || (s.stage === 'beaker' && bot && !bot.used);
    if (solid.current) solid.current.visible = s.stage === 'weighing' && have;
    setLiquid(liq.current, { time: state.clock.elapsedTime, absorb: CLEAR, surfaceView: 1, topY: s.stage === 'beaker' && bot && !bot.used ? heightAtVolume(SMALL, bot.mL) : 0.0005 });
  });
  return (
    <group ref={root} position={[SMALL_AT[which].x, 0, SMALL_AT[which].z]}>
      <Vessel profile={SMALL} liquidRef={liq} wall={0.01}>
        <mesh ref={solid} position={[0, 0.03, 0]} scale={[1, 0.4, 1]} visible={false}><sphereGeometry args={[0.1, 14, 10]} /><meshStandardMaterial color={jarHex(which)} roughness={0.9} /></mesh>
      </Vessel>
    </group>
  );
}

function DishThermometer({ useStore }) {
  return <Thermometer getC={() => useStore.getState().dish?.bulbC ?? 25} min={0} max={110} length={0.85} position={[-0.3, 0.02, 0.12]} rotation-z={0.25} />;
}
function BeakerThermometer({ useStore }) {
  return <Thermometer getC={() => useStore.getState().beaker?.bulbC ?? 25} min={0} max={110} length={0.9} position={[-0.13, 0.02, 0.05]} rotation-z={0.16} />;
}

export function FerriBench() {
  const useStore = useFerriBench;
  const bath = useRef(); const ring = useRef(); const bathGroup = useRef();
  const rxnRoot = useRef(); const rxn = useRef(); const foam = useRef(); const mohrSalt = useRef();
  const liquorMesh = useRef(); const dishRoot = useRef(); const liquor = useRef(); const crystals = useRef();
  const rod = useRef(); const rodDrop = useRef(); const cover = useRef(); const foil = useRef(); const dishSteam = useRef([]); const bathSteam = useRef([]); const bubbles = useRef([]); const ice = useRef();
  const rxnBubbles = useRef([]); const rxnSteam = useRef([]); const rxnTherm = useRef();
  const funnel = useRef(); const cakeMesh = useRef(); const bed = useRef();

  const innerGeo = useMemo(() => lathe(DISH.map(([r, y]) => [r * 0.97, y])), []);
  const outerGeo = useMemo(() => lathe(outerProfile(DISH, 0.022)), []);
  const spots = useMemo(() => {
    const rng = mulberry32(4242);
    return Array.from({ length: MAX_CRYSTALS }, () => ({ u: rng(), a: rng() * Math.PI * 2, ry: rng() * Math.PI, tilt: (rng() - 0.5) * 0.7, k: 0.7 + 0.6 * rng(), h: rng() }));
  }, []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const anim = useMemo(() => ({ pos: { ...DISH_PARK }, rx: { ...RXN_PARK }, rod: 0, key: '' }), []);

  useFrame((state, dtRaw) => {
    const s = useStore.getState();
    const dt = Math.min(dtRaw, 1 / 20); const t = state.clock.elapsedTime;
    const w = s.world; const bv = w.bview; const dv = w.dview;
    const onBath = s.stage === 'onBath'; const inBeaker = s.stage === 'beaker';
    const boiling = w.boilingBath;
    const k = 1 - Math.exp(-dt * 5);

    /* The bath, and what rises off it: it is on the plate unless the reaction beaker is. */
    if (bathGroup.current) bathGroup.current.visible = !inBeaker;
    setLiquid(bath.current, { time: t, absorb: CLEAR, surfaceView: 1, topY: 0.55, agitation: boiling ? 1 : 0 });
    if (ring.current) ring.current.material.emissiveIntensity = Math.min(1.6, Math.max(0, (s.plateC - 30) / 110));
    bubbles.current.forEach((m, i) => {
      if (!m) return;
      m.visible = boiling;
      if (boiling) { const u = (t * (0.6 + 0.1 * i) + i * 0.37) % 1; m.position.set(Math.cos(i * 2.1) * 0.3, 0.1 + u * 0.44, Math.sin(i * 2.1) * 0.3); m.scale.setScalar(0.012 + 0.018 * u); }
    });
    bathSteam.current.forEach((m, i) => {
      if (!m) return;
      m.visible = boiling && !onBath && !inBeaker;
      if (m.visible) { const u = (t * 0.4 + i * 0.27) % 1; m.position.set(Math.sin(i * 3.1 + t * 0.6) * 0.14, 0.05 + u * 0.8, Math.cos(i * 2.3) * 0.14); m.material.opacity = 0.14 * (1 - u); m.scale.setScalar(0.07 + 0.15 * u); }
    });

    /* The reaction beaker: on the plate while it is being used, on the bench otherwise. */
    const wantR = inBeaker ? RXN_ON : RXN_PARK;
    anim.rx.x += (wantR.x - anim.rx.x) * k; anim.rx.y += (wantR.y - anim.rx.y) * k; anim.rx.z += (wantR.z - anim.rx.z) * k;
    if (rxnRoot.current) rxnRoot.current.position.set(anim.rx.x, anim.rx.y, anim.rx.z);
    if (rxnRoot.current) rxnRoot.current.visible = s.stage === 'weighing' || s.stage === 'beaker';
    if (rxnTherm.current) rxnTherm.current.visible = inBeaker;
    if (mohrSalt.current) mohrSalt.current.visible = s.stage === 'weighing' && s.loaded.mohr > 0;
    const level = bv ? heightAtVolume(RXN, bv.liquidMl) : 0;
    if (bv) {
      const colour = bv.colour.linear;
      setLiquid(rxn.current, {
        time: t, surfaceView: 1, absorb: sceneAbsorption(colour, 1.0), topY: Math.max(level, 0.0005), scatter: Math.min(0.5, bv.turbid * 0.5), scatterColour: bv.scatterRgb,
        precip: [bv.scatterRgb[0], bv.scatterRgb[1], bv.scatterRgb[2], Math.min(1.2, bv.turbid * 1.5)],
        bed: [bv.bedRgb[0], bv.bedRgb[1], bv.bedRgb[2], bv.bedG > 0.003 ? 0.006 + 0.05 * Math.min(1, bv.bedG / 3) : 0],
        agitation: w.boilingBeaker ? 1 : Math.min(0.6, bv.foam * 1.2 + (s.beaker.h2o2 > 0.3 && s.beaker.tC > 50 ? 0.25 : 0)),
      });
    } else setLiquid(rxn.current, { time: t, surfaceView: 1, topY: 0.0005, scatter: 0, precip: [0.9, 0.9, 0.9, 0], bed: [0.9, 0.9, 0.9, 0], agitation: 0 });
    if (foam.current) {
      const f = bv ? bv.foam : 0; const room = Math.max(0.02, RXN_H - level);
      const hgt = Math.min(1.3, f) * room;
      foam.current.visible = f > 0.03;
      foam.current.scale.set(RXN_R * 0.96 * (f > 1 ? 1.12 : 1), Math.max(0.004, hgt), RXN_R * 0.96 * (f > 1 ? 1.12 : 1));
      foam.current.position.y = level + hgt / 2;
    }
    rxnBubbles.current.forEach((m, i) => {
      if (!m) return;
      m.visible = w.boilingBeaker;
      if (m.visible) { const u = (t * (0.7 + 0.1 * i) + i * 0.37) % 1; m.position.set(Math.cos(i * 2.1) * 0.17, 0.05 + u * Math.max(0.05, level - 0.05), Math.sin(i * 2.1) * 0.17); m.scale.setScalar(0.008 + 0.012 * u); }
    });
    rxnSteam.current.forEach((m, i) => {
      if (!m) return;
      const hot = Boolean(bv) && bv.tC > 70;
      m.visible = hot;
      if (hot) { const u = (t * 0.45 + i * 0.27) % 1; m.position.set(Math.sin(i * 3.1 + t * 0.6) * 0.08, RXN_H + u * 0.7, Math.cos(i * 2.3) * 0.08); m.material.opacity = Math.min(0.2, (bv.tC - 70) / 200) * (1 - u); m.scale.setScalar(0.06 + 0.13 * u); }
    });

    /* The dish: on the bath, in front of it, or in the ice. */
    const hasDish = Boolean(s.dish);
    const want = onBath ? DISH_ON : s.cooling === 'ice' && s.stage === 'standing' ? DISH_ICE : DISH_PARK;
    anim.pos.x += (want.x - anim.pos.x) * k; anim.pos.y += (want.y - anim.pos.y) * k; anim.pos.z += (want.z - anim.pos.z) * k;
    if (dishRoot.current) { dishRoot.current.visible = hasDish; dishRoot.current.position.set(anim.pos.x, anim.pos.y, anim.pos.z); }
    if (ice.current) ice.current.visible = s.stage === 'standing' && s.cooling === 'ice';
    if (cover.current) cover.current.visible = s.stage === 'standing' && s.cooling === 'slow';
    if (foil.current) foil.current.visible = s.stage === 'standing' && s.light === 'dark';

    const dLevel = dv ? heightAtVolume(DISH, Math.max(dv.liquidMl - 0.6 * (dv.crystalG / 2.13), 0)) : 0;
    if (liquorMesh.current) liquorMesh.current.visible = Boolean(dv) && dLevel > 0.004;
    if (liquor.current) {
      const colour = dv ? dv.colour.linear : [0.3, 0.6, 0.3];
      setLiquid(liquor.current, {
        time: t, surfaceView: 1, absorb: sceneAbsorption(colour, 0.8), topY: Math.max(dLevel, 0.001), scatter: dv ? Math.min(0.9, dv.turbid * 1.2) : 0, scatterColour: [0.6, 0.45, 0.12],
        agitation: onBath && dv && s.dish.tC > 70 ? 0.35 : 0,
      });
    }

    /* Crystals: as many and as big as the engine says, lying on the bowl in a mound that spreads as there are more of them. */
    if (crystals.current) {
      const g = dv ? dv.crystalG : 0; const sizeMm = dv ? dv.sizeMm : 0;
      const count = g < 0.02 ? 0 : Math.min(MAX_CRYSTALS, Math.round(70 + 90 * g));
      const size = Math.max(0.011, Math.min(0.06, 0.009 + sizeMm * 0.012));
      const pile = Math.min(0.5, Math.max(0.12, 0.13 + 0.075 * Math.sqrt(g)), Math.max(0.14, bowlR(Math.max(dLevel, 0.01)) + 0.05));
      const key = `${count}|${size.toFixed(4)}|${pile.toFixed(2)}`;
      if (key !== anim.key) {
        anim.key = key;
        crystals.current.count = count;
        const heap = 0.004 + 0.045 * Math.min(1, g / 8);
        for (let i = 0; i < count; i += 1) {
          const p = spots[i]; const r = pile * Math.sqrt(p.u);
          dummy.position.set(Math.cos(p.a) * r, bowlY(r) - 0.016 + size * 0.45 + heap * (1 - (r / pile) ** 2) * p.h, Math.sin(p.a) * r);
          dummy.rotation.set(p.tilt, p.ry, p.tilt * 0.5); dummy.scale.setScalar(size * p.k);
          dummy.updateMatrix(); crystals.current.setMatrixAt(i, dummy.matrix);
        }
        crystals.current.instanceMatrix.needsUpdate = true;
      }
      crystals.current.visible = count > 0;
      if (bed.current) {
        const bedH = 0.004 + 0.03 * Math.min(1, g / 8);
        bed.current.visible = count > 0;
        bed.current.scale.set(pile * 0.96, bedH, pile * 0.96);
        bed.current.position.y = bowlY(pile * 0.96) - 0.019 + bedH / 2;
      }
    }

    /* The glass rod: in the dish, or lifted out with the drop on it. */
    const lifted = s.rod && s.elapsed - s.rod.at < 25 && s.elapsed - s.rod.at >= 0 ? 1 : 0;
    anim.rod += (lifted - anim.rod) * (1 - Math.exp(-dt * 6));
    if (rod.current) {
      rod.current.position.set(0.12 + 0.45 * anim.rod, 0.16 + 0.55 * anim.rod, 0.18 - 0.1 * anim.rod);
      rod.current.rotation.z = -0.9 + 0.65 * anim.rod;
    }
    if (rodDrop.current) {
      const look = s.rod ? s.rod.look : 'none';
      rodDrop.current.visible = anim.rod > 0.5;
      rodDrop.current.material.color.set(look === 'crystals' ? '#7bd89a' : look === 'faint' ? '#5fc07f' : '#3f9a63');
      rodDrop.current.material.opacity = look === 'crystals' ? 1 : look === 'faint' ? 0.9 : 0.75;
      rodDrop.current.scale.setScalar(look === 'crystals' ? 1.35 : 1);
    }

    /* Steam off a hot dish. */
    dishSteam.current.forEach((m, i) => {
      if (!m) return;
      const hot = Boolean(s.dish) && s.dish.tC > 55;
      m.visible = hot;
      if (hot) { const u = (t * 0.45 + i * 0.21) % 1; m.position.set(0.1 + Math.sin(i * 3.1 + t) * 0.12, 0.2 + u * 0.7, Math.cos(i * 2.3) * 0.12); m.material.opacity = 0.13 * (1 - u); m.scale.setScalar(0.06 + 0.12 * u); }
    });

    /* The Buchner funnel and the cake on it. */
    const cake = w.cake;
    if (funnel.current) funnel.current.visible = s.stage === 'cake';
    if (cakeMesh.current) cakeMesh.current.visible = Boolean(cake) && !s.onGlass;
    if (cakeMesh.current && cake) {
      const r = 0.2 + 0.09 * Math.cbrt(Math.max(cake.grams, 0.1));
      cakeMesh.current.scale.set(r, 0.03 + 0.012 * Math.cbrt(Math.max(cake.grams, 0.1)), r);
      cakeMesh.current.material.color.set(cake.hex).multiplyScalar(1 - 0.35 * Math.min(1, cake.wetFrac * 8));
      cakeMesh.current.material.roughness = 0.35 + 0.55 * (1 - Math.min(1, cake.wetFrac * 8));
    }
  });

  return (
    <group>
      <Studio benchRadius={6.5} shadowScale={10} />
      <group position={[BAL.x, 0, BAL.z]} scale={BAL.s}>
        <PrepBalance useStore={useStore} x={0} z={0} parkBoat={[0.85, 0.1]} parkGlass={[-0.1, 1.15]} reagentHex={jarHex} productHex={productHex} />
      </group>
      <ReagentJars useStore={useStore} />
      <Bottles useStore={useStore} />
      <SmallBeaker useStore={useStore} which="oxA" />
      <SmallBeaker useStore={useStore} which="kox" />

      {/* Hot plate, the water bath that stands on it, and the reaction beaker that stands on it instead. */}
      <group position={[PLATE.x, 0, PLATE.z]}>
        <mesh position={[0, 0.0, 0]}><boxGeometry args={[1.1, 0.1, 1.05]} /><meshStandardMaterial color="#1c2433" roughness={0.5} metalness={0.4} /></mesh>
        <mesh ref={ring} position={[0, 0.052, 0]} rotation-x={-Math.PI / 2}><ringGeometry args={[0.2, 0.46, 48]} /><meshStandardMaterial color="#3b2a22" emissive="#f97316" emissiveIntensity={0} roughness={0.7} /></mesh>
        <group ref={bathGroup}>
          <Vessel profile={BATH} liquidRef={bath} position={[0, BATH_Y, 0]} wall={0.014}>
            {Array.from({ length: 7 }, (_, i) => (
              <mesh key={i} ref={(m) => { bubbles.current[i] = m; }} visible={false}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#ffffff" transparent opacity={0.6} roughness={0.1} /></mesh>
            ))}
          </Vessel>
          <group position={[0, RIM_Y, 0]}>
            {Array.from({ length: 5 }, (_, i) => (
              <mesh key={i} ref={(m) => { bathSteam.current[i] = m; }} visible={false}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#ffffff" transparent opacity={0.12} depthWrite={false} /></mesh>
            ))}
          </group>
        </group>
      </group>

      {/* The reaction beaker. */}
      <group ref={rxnRoot} position={[RXN_PARK.x, RXN_PARK.y, RXN_PARK.z]}>
        <Vessel profile={RXN} liquidRef={rxn} wall={0.012}>
          <mesh ref={mohrSalt} position={[0, 0.025, 0]} scale={[1, 0.4, 1]} visible={false}><sphereGeometry args={[0.13, 14, 10]} /><meshStandardMaterial color="#bcd8cf" roughness={0.85} /></mesh>
          <mesh ref={foam} visible={false}><cylinderGeometry args={[1, 1, 1, 24]} /><meshStandardMaterial color="#f6faf6" transparent opacity={0.8} roughness={0.9} depthWrite={false} /></mesh>
          {Array.from({ length: 6 }, (_, i) => (
            <mesh key={i} ref={(m) => { rxnBubbles.current[i] = m; }} visible={false}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#ffffff" transparent opacity={0.6} roughness={0.1} /></mesh>
          ))}
        </Vessel>
        <group ref={rxnTherm}><BeakerThermometer useStore={useStore} /></group>
        {Array.from({ length: 5 }, (_, i) => (
          <mesh key={i} ref={(m) => { rxnSteam.current[i] = m; }} visible={false}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#ffffff" transparent opacity={0.12} depthWrite={false} /></mesh>
        ))}
      </group>

      {/* The china dish, with the liquor, the crystals, the thermometer and the rod in it. */}
      <group ref={dishRoot} position={[DISH_PARK.x, DISH_PARK.y, DISH_PARK.z]} visible={false}>
        <group ref={ice} position={[0, -0.09, 0]} visible={false}>
          <mesh><cylinderGeometry args={[0.9, 0.85, 0.12, 40]} /><meshStandardMaterial color="#8fc6e6" transparent opacity={0.4} roughness={0.2} /></mesh>
          {ICE.map((c, i) => (
            <mesh key={i} position={[c.x, 0.08 + 0.03 * c.r, c.z]} rotation={[c.r, c.r * 2, 0]}><boxGeometry args={[0.2 * c.r + 0.1, 0.16, 0.2 * c.r + 0.08]} /><meshStandardMaterial color="#d8eefb" transparent opacity={0.65} roughness={0.12} /></mesh>
          ))}
        </group>
        <mesh geometry={outerGeo} castShadow><meshStandardMaterial color="#ece8df" roughness={0.3} metalness={0.02} side={THREE.DoubleSide} /></mesh>
        <mesh ref={liquorMesh} geometry={innerGeo}><liquidMaterial ref={liquor} side={THREE.DoubleSide} /></mesh>
        <mesh ref={bed} visible={false}><cylinderGeometry args={[1, 1, 1, 40]} /><meshStandardMaterial color="#2e9e57" roughness={0.55} transparent opacity={0.92} /></mesh>
        <instancedMesh ref={crystals} args={[null, null, MAX_CRYSTALS]} visible={false}>
          <octahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#3fae6d" roughness={0.3} metalness={0.05} transparent opacity={0.95} />
        </instancedMesh>
        <mesh ref={cover} position={[0, 0.02, 0]} visible={false}>
          <sphereGeometry args={[0.66, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#dbe9f6" transparent opacity={0.22} roughness={0.08} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
        <mesh ref={foil} position={[0, 0.02, 0]} visible={false}>
          <sphereGeometry args={[0.7, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#c9ced6" metalness={0.8} roughness={0.35} transparent opacity={0.34} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
        <DishThermometer useStore={useStore} />
        <mesh ref={rod} position={[0.12, 0.16, 0.18]} rotation-z={-0.9}>
          <cylinderGeometry args={[0.014, 0.014, 0.9, 12]} /><meshStandardMaterial color="#dbe9f6" transparent opacity={0.55} roughness={0.08} />
          <mesh ref={rodDrop} position={[0, -0.46, 0]} visible={false}><sphereGeometry args={[0.032, 12, 10]} /><meshStandardMaterial color="#3f9a63" transparent opacity={0.75} roughness={0.2} /></mesh>
        </mesh>
        {Array.from({ length: 5 }, (_, i) => (
          <mesh key={i} ref={(m) => { dishSteam.current[i] = m; }} visible={false}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#ffffff" transparent opacity={0.12} depthWrite={false} /></mesh>
        ))}
      </group>

      {/* The Buchner funnel on its filter flask, where the dish stood, once there is something to filter. */}
      <group ref={funnel} position={[DISH_PARK.x, 0, DISH_PARK.z - 0.1]} visible={false}>
        <Vessel profile={FLASK} wall={0.01} position={[0, 0, 0]} />
        <mesh position={[0, 0.78, 0]}><cylinderGeometry args={[0.1, 0.1, 0.12, 18]} /><meshStandardMaterial color="#e9e3d8" roughness={0.4} /></mesh>
        <mesh position={[0, 0.96, 0]}><cylinderGeometry args={[0.32, 0.1, 0.24, 36, 1, true]} /><meshStandardMaterial color="#f4f1ea" roughness={0.35} side={THREE.DoubleSide} /></mesh>
        <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.27, 0.27, 0.006, 36]} /><meshStandardMaterial color="#f7f7f2" roughness={0.9} /></mesh>
        <mesh ref={cakeMesh} position={[0, 0.915, 0]}><sphereGeometry args={[1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#2e9e57" roughness={0.6} /></mesh>
        <mesh position={[0.3, 0.3, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.02, 0.02, 0.3, 10]} /><meshStandardMaterial color="#334155" roughness={0.6} /></mesh>
      </group>
    </group>
  );
}

export default FerriBench;
