import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  getBrushedMetalTextures,
  getRiverPebbleTextures,
  getTravertineTextures,
  mulberry32,
} from './pbrTextures';

interface GrassBladeData {
  x: number;
  y: number;
  z: number;
  yaw: number;
  leanX: number;
  leanZ: number;
  height: number;
  widthScale: number;
  phase: number;
  colorHex: string;
}

interface PebbleSpec {
  seed: number;
  color: string;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  bumpScale: number;
  roughness: number;
  envMapIntensity: number;
}

const BOTANICAL_STOPS: Array<{ threshold: number; color: string }> = [
  { threshold: 0.88, color: '#BBA67A' }, // dried warm oat
  { threshold: 0.8, color: '#A5966B' }, // sand grass
  { threshold: 0.58, color: '#8E9764' }, // sunlit meadow
  { threshold: 0.36, color: '#788557' }, // muted sage
  { threshold: 0.16, color: '#5C6F3D' }, // warm olive
];

function pickBotanicalColor(roll: number): string {
  for (const stop of BOTANICAL_STOPS) {
    if (roll > stop.threshold) return stop.color;
  }
  return '#4A5E31'; // deep olive base
}

const PEBBLE_SPECS: PebbleSpec[] = [
  {
    seed: 1.4,
    color: '#D6C7B0',
    position: [-1.08, -1.11, 0.62],
    rotation: [0.08, 0.65, -0.05],
    scale: [0.21, 0.095, 0.16],
    bumpScale: 0.012,
    roughness: 0.86,
    envMapIntensity: 0.65,
  },
  {
    seed: 3.8,
    color: '#C3B39B',
    position: [-0.86, -1.13, 0.78],
    rotation: [-0.06, -0.45, 0.04],
    scale: [0.13, 0.068, 0.11],
    bumpScale: 0.01,
    roughness: 0.84,
    envMapIntensity: 0.65,
  },
  {
    seed: 6.2,
    color: '#878A75',
    position: [1.06, -1.11, 0.56],
    rotation: [0.05, 1.12, 0.04],
    scale: [0.18, 0.082, 0.14],
    bumpScale: 0.012,
    roughness: 0.82,
    envMapIntensity: 0.7,
  },
];

/** Fixed low fluted circular travertine boutique pedestal with brushed-gold inlay rim */
function BoutiquePedestal() {
  const travertine = useMemo(() => getTravertineTextures(), []);
  const brushedGold = useMemo(() => getBrushedMetalTextures('radial'), []);

  const plinthGeo = useMemo(() => {
    const fluteCount = 32;
    const outerR = 1.18;
    const fluteDepth = 0.032;
    const segments = fluteCount * 8;

    const shape = new THREE.Shape();
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const angle = t * Math.PI * 2;
      const wave = Math.sin(((t * fluteCount) % 1) * Math.PI);
      const r = outerR - fluteDepth * Math.pow(wave, 1.35);
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.015,
      bevelSegments: 3,
      curveSegments: 1,
    });
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const u = (Math.atan2(pos.getZ(i), pos.getX(i)) + Math.PI) / (Math.PI * 2);
      const v = (pos.getY(i) + 0.03) / 0.24;
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => () => plinthGeo.dispose(), [plinthGeo]);

  return (
    <group position={[0, -1.16, 0]}>
      <mesh geometry={plinthGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={travertine.map}
          bumpMap={travertine.bumpMap}
          bumpScale={0.02}
          roughnessMap={travertine.roughnessMap}
          roughness={0.84}
          metalness={0.02}
          envMapIntensity={0.85}
        />
      </mesh>

      <mesh position={[0, 0.175, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
        <torusGeometry args={[1.165, 0.014, 16, 96]} />
        <meshStandardMaterial
          color="#D8B35B"
          metalness={0.95}
          roughness={0.22}
          roughnessMap={brushedGold.roughnessMap}
          bumpMap={brushedGold.bumpMap}
          bumpScale={0.003}
          envMapIntensity={1.55}
        />
      </mesh>

      <mesh position={[0, -0.04, 0]} receiveShadow>
        <cylinderGeometry args={[1.04, 1.09, 0.04, 64]} />
        <meshStandardMaterial color="#343B28" roughness={0.62} metalness={0.08} />
      </mesh>
    </group>
  );
}

/** Tapered V-folded 3D curved grass blade with root-to-tip vertex shading */
function buildGrassBladeGeometry(): THREE.BufferGeometry {
  const segs = 5;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = Math.pow(t, 1.85) * 0.24;
    const halfW = i === segs ? 0.002 : (1 - Math.pow(t, 1.3)) * 0.018 + 0.002;
    const ridgeDepth = (1 - t) * 0.009;
    const cr = 0.42 + t * 0.58;
    const cg = 0.48 + t * 0.52;
    const cb = 0.34 + t * 0.62;

    positions.push(-halfW, t, z, 0, t, z + ridgeDepth, halfW, t, z);
    colors.push(
      cr, cg, cb,
      Math.min(1, cr * 1.05), Math.min(1, cg * 1.05), Math.min(1, cb * 1.04),
      cr, cg, cb
    );
  }

  for (let i = 0; i < segs; i++) {
    const r0 = i * 3;
    const r1 = (i + 1) * 3;
    indices.push(r0, r1, r0 + 1, r0 + 1, r1, r1 + 1, r0 + 1, r1 + 1, r0 + 2, r0 + 2, r1 + 1, r1 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** 112 instanced V-folded grass blades in 5 organic clusters behind/beside the pedestal */
function NaturalBotanicalGrass() {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const bladeGeo = useMemo(() => buildGrassBladeGeometry(), []);

  const blades = useMemo<GrassBladeData[]>(() => {
    const rng = mulberry32(9021);
    const list: GrassBladeData[] = [];
    // Rear arc around pedestal (-Z is 1.5*PI; front +Z stays unobstructed)
    const clusters = [
      { angle: Math.PI * 1.04, spread: 0.14, count: 22, hMin: 0.42, hMax: 0.86 },
      { angle: Math.PI * 1.25, spread: 0.18, count: 26, hMin: 0.48, hMax: 0.98 },
      { angle: Math.PI * 1.5, spread: 0.22, count: 22, hMin: 0.38, hMax: 0.72 },
      { angle: Math.PI * 1.74, spread: 0.17, count: 24, hMin: 0.46, hMax: 0.94 },
      { angle: Math.PI * 1.94, spread: 0.12, count: 18, hMin: 0.4, hMax: 0.8 },
    ];

    for (const c of clusters) {
      for (let i = 0; i < c.count; i++) {
        const ang = c.angle + (rng() - 0.5) * c.spread * 2;
        const radius = 1.15 + rng() * 0.23;
        const x = Math.cos(ang) * radius;
        const z = Math.sin(ang) * radius;
        list.push({
          x,
          y: -1.18,
          z,
          yaw: Math.atan2(x, z) + (rng() - 0.5) * 0.58,
          leanX: 0.08 + rng() * 0.28,
          leanZ: (rng() - 0.5) * 0.22,
          height: c.hMin + rng() * (c.hMax - c.hMin),
          widthScale: 0.75 + rng() * 0.53,
          phase: rng() * Math.PI * 2,
          colorHex: pickBotanicalColor(rng()),
        });
      }
    }
    return list;
  }, []);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const tempColor = new THREE.Color();
    for (let i = 0; i < blades.length; i++) {
      const b = blades[i];
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(b.leanX, b.yaw, b.leanZ);
      dummy.scale.set(b.widthScale, b.height, b.widthScale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      tempColor.set(b.colorHex);
      mesh.setColorAt(i, tempColor);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [blades, dummy]);

  useEffect(() => () => bladeGeo.dispose(), [bladeGeo]);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < blades.length; i++) {
      const b = blades[i];
      const wave = Math.sin(t * 1.15 + b.phase) * 0.045 + Math.sin(t * 0.45 + b.x * 1.1) * 0.032;
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(
        b.leanX + wave * b.height,
        b.yaw,
        b.leanZ + Math.cos(t * 0.85 + b.phase * 0.7) * 0.022 * b.height
      );
      dummy.scale.set(b.widthScale, b.height, b.widthScale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[bladeGeo, undefined, blades.length]} castShadow receiveShadow>
      <meshStandardMaterial
        vertexColors
        roughness={0.68}
        metalness={0.02}
        side={THREE.DoubleSide}
        envMapIntensity={0.75}
      />
    </instancedMesh>
  );
}

function buildOrganicPebbleGeometry(seed: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 3);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const lobe =
      1 +
      Math.sin(vx * 2.1 + seed) * 0.08 +
      Math.cos(vz * 2.4 - seed * 0.7) * 0.06 +
      Math.sin((vx + vz) * 1.6 + seed * 1.3) * 0.04;
    pos.setXYZ(i, vx * lobe, vy * lobe * (vy < 0 ? 0.72 : 1.0), vz * lobe);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Three smooth river/limestone pebbles grounding the travertine plinth */
function NaturalPebbles() {
  const pebbleTex = useMemo(() => getRiverPebbleTextures(), []);
  const geos = useMemo(() => PEBBLE_SPECS.map((spec) => buildOrganicPebbleGeometry(spec.seed)), []);

  useEffect(() => () => geos.forEach((g) => g.dispose()), [geos]);

  return (
    <group>
      {PEBBLE_SPECS.map((spec, idx) => (
        <mesh
          key={spec.seed}
          geometry={geos[idx]}
          position={spec.position}
          rotation={spec.rotation}
          scale={spec.scale}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color={spec.color}
            map={pebbleTex.map}
            bumpMap={pebbleTex.bumpMap}
            bumpScale={spec.bumpScale}
            roughnessMap={pebbleTex.roughnessMap}
            roughness={spec.roughness}
            metalness={0.02}
            envMapIntensity={spec.envMapIntensity}
          />
        </mesh>
      ))}
    </group>
  );
}

/** Fixed editorial stage combining fluted travertine plinth, swaying grass & river pebbles */
export function BotanicalStage() {
  return (
    <>
      <BoutiquePedestal />
      <NaturalBotanicalGrass />
      <NaturalPebbles />
    </>
  );
}
