/**
 * Realism — one pass over whatever scene it is put in, so every bench gets the same care without each scene asking:
 * grain on wood, speckle on a table top, a drawn-out highlight on metal, soft shadows fitted to the apparatus, a halo on
 * small lights, and a step down to a lighter picture on a computer that cannot keep up.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, Box3, Sphere, Sprite, SpriteMaterial, Vector3 } from 'three';
import { brushed, grain, halo, resin } from './textures.js';
import { grainLay, haloRadius, haloStrength, surfaceOf } from './dress.js';
import { isScenery } from './FitView.jsx';
import { quality, tally, WARMUP_S } from '../quality.js';
import { isProbe } from '../probe.js';

const GLOW_LAYER = 1;                                   // the contact-shadow camera looks at layer 0 only, so halos cast none
const v = new Vector3();
const box = new Box3();
/* Not a flag on the mesh: a re-render hands a mesh a fresh userData, and it would be dressed (and given a halo) twice. */
const done = new WeakSet();

/** A copy of a shared texture with its own tiling; the picture itself is uploaded once. */
function tiled(tex, u, w) {
  const t = tex.clone(); t.repeat.set(u, w); t.needsUpdate = true;
  return t;
}

function paintSurface(mesh, kind) {
  const m = mesh.material; const a = mesh.geometry.parameters ?? {};
  if (kind === 'metal') { m.roughnessMap = brushed(); m.roughness = Math.min(1, m.roughness * 1.18); }
  else if (kind === 'wood') {
    const { turn, along, across } = grainLay(a);
    m.map = tiled(grain(), along, across); m.map.rotation = turn ? Math.PI / 2 : 0; m.bumpMap = m.map; m.bumpScale = 0.6; m.color.multiplyScalar(1.22);
  } else {
    const t = resin(); const along = a.width / 1.4; const across = a.depth / 1.4;
    m.map = tiled(t.map, along, across); m.roughnessMap = tiled(t.roughness, along, across); m.color.multiplyScalar(1.15);
  }
  m.needsUpdate = true;
}

function addHalo(mesh, radius, glows) {
  const mat = new SpriteMaterial({ map: halo(), blending: AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false });
  const sprite = new Sprite(mat);
  mesh.geometry.boundingSphere && sprite.position.copy(mesh.geometry.boundingSphere.center);
  const s = mesh.getWorldScale(v); const k = radius / Math.max(s.x, s.y, s.z, 1e-6);
  sprite.scale.set(k, k, k);
  sprite.layers.set(GLOW_LAYER);
  sprite.raycast = () => {};                            // a halo is light, not something to click
  mesh.add(sprite);
  glows.push({ mesh, sprite });
}

const watchQuality = (cb) => quality.subscribe(cb);

function dress(scene, glows) {
  scene.traverse((o) => {
    if (!o.isMesh || done.has(o) || !o.geometry || !o.material || Array.isArray(o.material)) return;
    done.add(o);
    const m = o.material;
    if (m.isShaderMaterial || !m.isMeshStandardMaterial) return;
    const opaque = !m.transparent && !(m.transmission > 0);
    if (opaque) { o.receiveShadow = true; if (!o.isInstancedMesh && !isScenery(o)) o.castShadow = true; }
    const kind = surfaceOf(o);
    if (kind) paintSurface(o, kind);
    const radius = haloRadius(o, o.getWorldScale(v).x);
    if (radius > 0) addHalo(o, radius, glows);
  });
}

/** Aim and size the key light's shadow camera at the apparatus, so the shadow map is spent on it and not on the room. */
function fitShadows(scene) {
  let key = null; const apparatus = new Box3();
  scene.traverse((o) => {
    if (o.isDirectionalLight && (!key || o.intensity > key.intensity)) key = o;
    if (!o.isMesh || o.isInstancedMesh || !o.geometry || isScenery(o)) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    apparatus.union(box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
  });
  if (!key || apparatus.isEmpty()) return;
  const { center, radius } = apparatus.getBoundingSphere(new Sphere());
  const r = Math.min(9, Math.max(0.3, radius * 1.1));
  if (key.userData.fitted && Math.abs(key.userData.fitted - r) < r * 0.15) return;   // refitting every time would make shadows swim
  key.userData.fitted = r;
  key.userData.from ??= key.position.clone().normalize();             // as the scene composed it, towards the origin
  key.position.copy(center).addScaledVector(key.userData.from, r * 3);
  key.parent?.worldToLocal(key.position);                            // some scenes stand their room below the origin
  key.target.position.copy(center); key.target.updateMatrixWorld();
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0002; key.shadow.normalBias = r * 0.004;
  Object.assign(key.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: r * 0.5, far: r * 6 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.map?.dispose(); key.shadow.map = null;
}

export function Realism() {
  const get = useThree((s) => s.get);
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const setDpr = useThree((s) => s.setDpr);
  const level = useSyncExternalStore(watchQuality, () => quality.state);
  const frames = useRef(0);
  const glows = useRef([]);
  const pace = useRef({ t: 0, n: 0, bad: 0, slow: false });
  const probing = isProbe();

  useEffect(() => { camera.layers.enable(GLOW_LAYER); }, [camera]);

  useEffect(() => {
    if (probing || level !== 'lite') return;
    setDpr(1);
    gl.shadowMap.enabled = false;
    get().scene.traverse((o) => { if (o.material && !Array.isArray(o.material)) o.material.needsUpdate = true; });
  }, [level, probing, gl, setDpr, get]);

  useEffect(() => {
    const list = glows.current;
    return () => { for (const { mesh, sprite } of list) { mesh.remove(sprite); sprite.material.dispose(); } list.length = 0; };
  }, []);

  useFrame((s, dt) => {
    frames.current += 1;
    const f = frames.current;
    if (f === 2 || f % 40 === 0) {                      // parts appear as an experiment goes on: a weight, a lead, a deposit
      dress(s.scene, glows.current);
      if (!probing && quality.state === 'full') fitShadows(s.scene);
    }
    for (const g of glows.current) {
      const o = haloStrength(g.mesh.material);
      g.sprite.visible = o > 0.01; g.sprite.material.opacity = o;
      if (g.sprite.visible) g.sprite.material.color.copy(g.mesh.material.emissive);
    }
    if (!probing && s.clock.elapsedTime > WARMUP_S && quality.state === 'full') {
      pace.current = tally(pace.current, dt);
      if (pace.current.slow) quality.send('SLOW');
    }
  });
  return null;
}
