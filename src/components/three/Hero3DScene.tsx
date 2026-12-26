import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { Hero3DFallback } from './Hero3DFallback';
import { getBrushedMetalTextures, getRiverPebbleTextures, getTravertineTextures } from './pbrTextures';
import { PerfumeModel } from './models/PerfumeModel';
import { WatchModel } from './models/WatchModel';
import { HeadphonesModel } from './models/HeadphonesModel';
import { CrossbodyBagModel } from './models/CrossbodyBagModel';

export type Hero3DVariant = 'perfume' | 'watch' | 'audio' | 'bag';

export interface Hero3DSceneProps {
  variant?: Hero3DVariant;
  onDragChange?: (dragging: boolean) => void;
  onFirstInteract?: () => void;
}

interface DragState {
  pointerX: number;
  pointerY: number;
  dragging: boolean;
  lastX: number;
  lastY: number;
  targetYaw: number;
  targetPitch: number;
  velocityYaw: number;
  velocityPitch: number;
  hasInteracted: boolean;
}

const MAX_PITCH_RAD = 0.49; // ±28° comfortable vertical tilt without flipping

const VARIANT_ACCENT: Record<Hero3DVariant, string> = {
  perfume: '#F7DFB2',
  watch: '#DDE5BF',
  audio: '#F2E5CF',
  bag: '#F2D8B4',
};

const VARIANT_Y_OFFSET: Record<Hero3DVariant, number> = {
  perfume: 0.2,
  watch: 0.06,
  audio: 0.05,
  bag: -0.14,
};

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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
      const flutePhase = (t * fluteCount) % 1;
      const wave = Math.sin(flutePhase * Math.PI);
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
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const u = (Math.atan2(z, x) + Math.PI) / (Math.PI * 2);
      const v = (y + 0.03) / 0.24;
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      plinthGeo.dispose();
    };
  }, [plinthGeo]);

  return (
    <group position={[0, -1.16, 0]}>
      {/* Main low fluted travertine disc (bottom ~ -1.18, top ~ -0.98) */}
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

      {/* Thin brushed champagne-gold inlay rim nested on the upper edge */}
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

      {/* Subtle recessed dark-olive architectural shadow foot */}
      <mesh position={[0, -0.04, 0]} receiveShadow>
        <cylinderGeometry args={[1.04, 1.09, 0.04, 64]} />
        <meshStandardMaterial color="#343B28" roughness={0.62} metalness={0.08} />
      </mesh>
    </group>
  );
}

/** Build a tapered, V-folded 3D curved grass blade with root-to-tip vertex color shading */
function buildGrassBladeGeometry(): THREE.BufferGeometry {
  const segs = 5;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const y = t;
    const z = Math.pow(t, 1.85) * 0.24;
    // Smoothly taper from wider root to needle-fine tip
    const halfW = i === segs ? 0.002 : (1 - Math.pow(t, 1.3)) * 0.018 + 0.002;
    const ridgeDepth = (1 - t) * 0.009;

    // Darker grounded olive at root -> sunlit bright neutral at tip
    const cr = 0.42 + t * 0.58;
    const cg = 0.48 + t * 0.52;
    const cb = 0.34 + t * 0.62;

    // Left edge, raised V-fold center midrib, right edge
    positions.push(-halfW, y, z);
    colors.push(cr, cg, cb);

    positions.push(0, y, z + ridgeDepth);
    colors.push(Math.min(1, cr * 1.05), Math.min(1, cg * 1.05), Math.min(1, cb * 1.04));

    positions.push(halfW, y, z);
    colors.push(cr, cg, cb);
  }

  for (let i = 0; i < segs; i++) {
    const r0 = i * 3;
    const r1 = (i + 1) * 3;
    // Left facet
    indices.push(r0, r1, r0 + 1);
    indices.push(r0 + 1, r1, r1 + 1);
    // Right facet
    indices.push(r0 + 1, r1 + 1, r0 + 2);
    indices.push(r0 + 2, r1 + 1, r1 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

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

const BOTANICAL_PALETTE = [
  '#4A5E31', // deep olive
  '#5C6F3D', // warm olive
  '#788557', // muted sage
  '#8E9764', // sunlit meadow
  '#BBA67A', // dried warm oat
  '#A5966B', // sand grass
];

/** 112 instanced V-folded curved grass blades in 5 organic clusters behind/beside the pedestal */
function NaturalBotanicalGrass() {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const bladeGeo = useMemo(() => buildGrassBladeGeometry(), []);

  const blades = useMemo<GrassBladeData[]>(() => {
    const rng = mulberry32(9021);
    const list: GrassBladeData[] = [];

    // 5 natural clusters along the REAR & rear-sides (angle in XZ plane: 1.5*PI is -Z rear, 0.5*PI is +Z front kept clear)
    const clusters = [
      { angle: Math.PI * 1.04, spread: 0.14, count: 22, hMin: 0.42, hMax: 0.86 }, // rear-left flank
      { angle: Math.PI * 1.25, spread: 0.18, count: 26, hMin: 0.48, hMax: 0.98 }, // rear-left-back
      { angle: Math.PI * 1.5, spread: 0.22, count: 22, hMin: 0.38, hMax: 0.72 }, // rear-center low tuft
      { angle: Math.PI * 1.74, spread: 0.17, count: 24, hMin: 0.46, hMax: 0.94 }, // rear-right-back
      { angle: Math.PI * 1.94, spread: 0.12, count: 18, hMin: 0.4, hMax: 0.8 }, // rear-right flank
    ];

    for (const c of clusters) {
      for (let i = 0; i < c.count; i++) {
        const ang = c.angle + (rng() - 0.5) * c.spread * 2;
        const radius = 1.15 + rng() * 0.23;
        const x = Math.cos(ang) * radius;
        const z = Math.sin(ang) * radius;
        // Local +Z faces radially outward away from the product
        const yaw = Math.atan2(x, z) + (rng() - 0.5) * 0.58;
        const height = c.hMin + rng() * (c.hMax - c.hMin);
        const widthScale = 0.75 + rng() * 0.53;
        const leanX = 0.08 + rng() * 0.28;
        const leanZ = (rng() - 0.5) * 0.22;
        const phase = rng() * Math.PI * 2;

        // ~20% dried warm-oat/sand accents for editorial warmth
        const roll = rng();
        let colorHex = BOTANICAL_PALETTE[0];
        if (roll > 0.88) colorHex = BOTANICAL_PALETTE[4];
        else if (roll > 0.8) colorHex = BOTANICAL_PALETTE[5];
        else if (roll > 0.58) colorHex = BOTANICAL_PALETTE[3];
        else if (roll > 0.36) colorHex = BOTANICAL_PALETTE[2];
        else if (roll > 0.16) colorHex = BOTANICAL_PALETTE[1];

        list.push({
          x,
          y: -1.18,
          z,
          yaw,
          leanX,
          leanZ,
          height,
          widthScale,
          phase,
          colorHex,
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

  useEffect(() => {
    return () => {
      bladeGeo.dispose();
    };
  }, [bladeGeo]);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = state.clock.elapsedTime;

    for (let i = 0; i < blades.length; i++) {
      const b = blades[i];
      const wave =
        Math.sin(t * 1.15 + b.phase) * 0.045 +
        Math.sin(t * 0.45 + b.x * 1.1) * 0.032;
      const swayX = wave * b.height;
      const swayZ = Math.cos(t * 0.85 + b.phase * 0.7) * 0.022 * b.height;

      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(b.leanX + swayX, b.yaw, b.leanZ + swayZ);
      dummy.scale.set(b.widthScale, b.height, b.widthScale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[bladeGeo, undefined, blades.length]}
      castShadow
      receiveShadow
    >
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

/** Build a smooth, organically sculpted river/limestone pebble geometry */
function buildOrganicPebbleGeometry(seed: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 3);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    // Gentle asymmetric river-worn lobes
    const lobe =
      1 +
      Math.sin(vx * 2.1 + seed) * 0.08 +
      Math.cos(vz * 2.4 - seed * 0.7) * 0.06 +
      Math.sin((vx + vz) * 1.6 + seed * 1.3) * 0.04;
    // Slightly flatten bottom face so pebbles sit naturally grounded
    const yScale = vy < 0 ? 0.72 : 1.0;
    pos.setXYZ(i, vx * lobe, vy * lobe * yScale, vz * lobe);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Three smooth river/limestone pebbles tucked organically beside the travertine plinth */
function NaturalPebbles() {
  const pebbleTex = useMemo(() => getRiverPebbleTextures(), []);

  const geos = useMemo(
    () => [
      buildOrganicPebbleGeometry(1.4),
      buildOrganicPebbleGeometry(3.8),
      buildOrganicPebbleGeometry(6.2),
    ],
    []
  );

  useEffect(() => {
    return () => {
      geos.forEach((g) => g.dispose());
    };
  }, [geos]);

  return (
    <group>
      {/* Medium warm-travertine river pebble */}
      <mesh
        geometry={geos[0]}
        position={[-1.08, -1.11, 0.62]}
        rotation={[0.08, 0.65, -0.05]}
        scale={[0.21, 0.095, 0.16]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color="#D6C7B0"
          map={pebbleTex.map}
          bumpMap={pebbleTex.bumpMap}
          bumpScale={0.012}
          roughnessMap={pebbleTex.roughnessMap}
          roughness={0.86}
          metalness={0.02}
          envMapIntensity={0.65}
        />
      </mesh>

      {/* Small pale-sand pebble nestled beside it */}
      <mesh
        geometry={geos[1]}
        position={[-0.86, -1.13, 0.78]}
        rotation={[-0.06, -0.45, 0.04]}
        scale={[0.13, 0.068, 0.11]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color="#C3B39B"
          map={pebbleTex.map}
          bumpMap={pebbleTex.bumpMap}
          bumpScale={0.01}
          roughnessMap={pebbleTex.roughnessMap}
          roughness={0.84}
          metalness={0.02}
          envMapIntensity={0.65}
        />
      </mesh>

      {/* Medium muted olive-slate river stone balancing the opposite side */}
      <mesh
        geometry={geos[2]}
        position={[1.06, -1.11, 0.56]}
        rotation={[0.05, 1.12, 0.04]}
        scale={[0.18, 0.082, 0.14]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color="#878A75"
          map={pebbleTex.map}
          bumpMap={pebbleTex.bumpMap}
          bumpScale={0.012}
          roughnessMap={pebbleTex.roughnessMap}
          roughness={0.82}
          metalness={0.03}
          envMapIntensity={0.7}
        />
      </mesh>
    </group>
  );
}

/** Gentle golden-hour rim light gliding slowly across glass, jade, metal & leather */
function SweepingRimLight({ color }: { color: string }) {
  const lightRef = useRef<THREE.PointLight | null>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (lightRef.current) {
      lightRef.current.position.set(
        Math.sin(t * 0.28) * 3.2,
        1.85 + Math.cos(t * 0.22) * 0.4,
        -2.3 + Math.cos(t * 0.28) * 1.0
      );
    }
  });

  return <pointLight ref={lightRef} intensity={3.2} distance={9} decay={2} color={color} />;
}

/** Product turntable with free 360° yaw, ±28° pitch, inertia & cinematic switch-in */
function StudioProductRig({
  drag,
  variant,
}: {
  drag: React.MutableRefObject<DragState>;
  variant: Hero3DVariant;
}) {
  const rootRef = useRef<THREE.Group | null>(null);
  const contentRef = useRef<THREE.Group | null>(null);
  const currentYaw = useRef(0);
  const currentPitch = useRef(0);
  const entryProgress = useRef(1);

  useEffect(() => {
    entryProgress.current = 0;
  }, [variant]);

  const baseY = VARIANT_Y_OFFSET[variant];

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    if (entryProgress.current < 1) {
      entryProgress.current = Math.min(1, entryProgress.current + dt * 1.85);
    }
    const easeOut = 1 - Math.pow(1 - entryProgress.current, 3);

    if (!drag.current.dragging) {
      drag.current.targetYaw += drag.current.velocityYaw * dt * 60;
      drag.current.velocityYaw *= Math.pow(0.89, dt * 60);

      drag.current.targetPitch = THREE.MathUtils.clamp(
        drag.current.targetPitch + drag.current.velocityPitch * dt * 60,
        -MAX_PITCH_RAD,
        MAX_PITCH_RAD
      );
      drag.current.velocityPitch *= Math.pow(0.86, dt * 60);

      drag.current.targetYaw += Math.sin(t * 0.46) * dt * 0.045;
    }

    const parallaxYaw = drag.current.dragging ? 0 : drag.current.pointerX * 0.14;
    const parallaxPitch = drag.current.dragging ? 0 : drag.current.pointerY * 0.06;

    const entryYawOffset = (1 - easeOut) * 0.65;
    const desiredYaw = drag.current.targetYaw + parallaxYaw + entryYawOffset;
    const desiredPitch = THREE.MathUtils.clamp(
      drag.current.targetPitch + parallaxPitch,
      -MAX_PITCH_RAD,
      MAX_PITCH_RAD
    );

    currentYaw.current = THREE.MathUtils.lerp(currentYaw.current, desiredYaw, Math.min(1, dt * 7.5));
    currentPitch.current = THREE.MathUtils.lerp(currentPitch.current, desiredPitch, Math.min(1, dt * 7));

    if (rootRef.current) {
      rootRef.current.rotation.y = currentYaw.current;
      rootRef.current.rotation.x = currentPitch.current;
      rootRef.current.position.y = baseY - (1 - easeOut) * 0.16 + Math.sin(t * 1.05) * 0.025;
    }

    if (contentRef.current) {
      const s = 0.9 + 0.1 * easeOut;
      contentRef.current.scale.set(s, s, s);
    }
  });

  return (
    <group ref={rootRef} position={[0, baseY, 0]} scale={0.84}>
      <group ref={contentRef}>
        {variant === 'perfume' && <PerfumeModel />}
        {variant === 'watch' && <WatchModel />}
        {variant === 'audio' && <HeadphonesModel />}
        {variant === 'bag' && <CrossbodyBagModel />}
      </group>
    </group>
  );
}

class SceneErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

export default function Hero3DScene({
  variant = 'perfume',
  onDragChange,
  onFirstInteract,
}: Hero3DSceneProps) {
  const drag = useRef<DragState>({
    pointerX: 0,
    pointerY: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    targetYaw: 0,
    targetPitch: 0,
    velocityYaw: 0,
    velocityPitch: 0,
    hasInteracted: false,
  });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [canRenderWebGL, setCanRenderWebGL] = useState(true);
  const [isInView, setIsInView] = useState(true);
  const [isTabVisible, setIsTabVisible] = useState(
    () => (typeof document === 'undefined' ? true : document.visibilityState === 'visible')
  );

  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setCanRenderWebGL(false);
      return;
    }
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if (!gl) setCanRenderWebGL(false);
    } catch {
      setCanRenderWebGL(false);
    }
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setIsInView(entry.isIntersecting);
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [canRenderWebGL]);

  useEffect(() => {
    const onVisibilityChange = () => setIsTabVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  useEffect(() => {
    drag.current.targetYaw = 0;
    drag.current.targetPitch = 0;
    drag.current.velocityYaw = 0;
    drag.current.velocityPitch = 0;
  }, [variant]);

  const dpr = useMemo<[number, number]>(() => [1, 2], []);

  if (!canRenderWebGL) {
    return <Hero3DFallback variant={variant} />;
  }

  const endDrag = (el: HTMLDivElement, pointerId?: number) => {
    if (pointerId !== undefined) {
      try {
        if (el.hasPointerCapture?.(pointerId)) {
          el.releasePointerCapture(pointerId);
        }
      } catch {
        // ignore pointer capture release errors on synthetic events
      }
    }
    if (drag.current.dragging) {
      drag.current.dragging = false;
      onDragChange?.(false);
    }
  };

  return (
    <SceneErrorBoundary fallback={<Hero3DFallback variant={variant} />}>
      <div
        ref={containerRef}
        className="relative h-full w-full cursor-grab active:cursor-grabbing select-none touch-none"
        aria-label="معاينة ثلاثية الأبعاد تفاعلية — اسحب للتدوير 360 درجة"
        onPointerDown={(e) => {
          drag.current.dragging = true;
          drag.current.lastX = e.clientX;
          drag.current.lastY = e.clientY;
          drag.current.velocityYaw = 0;
          drag.current.velocityPitch = 0;
          try {
            e.currentTarget.setPointerCapture?.(e.pointerId);
          } catch {
            // ignore synthetic event capture errors
          }
          onDragChange?.(true);
          if (!drag.current.hasInteracted) {
            drag.current.hasInteracted = true;
            onFirstInteract?.();
          }
        }}
        onPointerUp={(e) => endDrag(e.currentTarget, e.pointerId)}
        onPointerCancel={(e) => endDrag(e.currentTarget, e.pointerId)}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          drag.current.pointerX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          drag.current.pointerY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
          if (drag.current.dragging) {
            const dx = e.clientX - drag.current.lastX;
            const dy = e.clientY - drag.current.lastY;
            drag.current.lastX = e.clientX;
            drag.current.lastY = e.clientY;

            const deltaYaw = dx * 0.011;
            const deltaPitch = dy * 0.008;
            drag.current.targetYaw += deltaYaw;
            drag.current.targetPitch = THREE.MathUtils.clamp(
              drag.current.targetPitch + deltaPitch,
              -MAX_PITCH_RAD,
              MAX_PITCH_RAD
            );
            drag.current.velocityYaw = deltaYaw * 0.55;
            drag.current.velocityPitch = deltaPitch * 0.45;
          }
        }}
        onPointerLeave={(e) => {
          drag.current.pointerX = 0;
          drag.current.pointerY = 0;
          if (!e.currentTarget.hasPointerCapture?.(e.pointerId)) {
            endDrag(e.currentTarget);
          }
        }}
      >
        <Canvas
          frameloop={isInView && isTabVisible ? 'always' : 'demand'}
          shadows="percentage"
          dpr={dpr}
          camera={{ position: [0, 0.34, 4.95], fov: 32 }}
          gl={{
            alpha: true,
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
        >
          {/* Warm golden-hour editorial photography lighting */}
          <ambientLight intensity={0.44} color="#FFF8EA" />
          <directionalLight
            position={[4.6, 5.0, 3.8]}
            intensity={1.9}
            color="#FFECC8"
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-bias={-0.0004}
            shadow-normalBias={0.02}
          />
          <directionalLight position={[-4.4, 2.6, -2.4]} intensity={0.72} color="#EBE1CC" />
          <directionalLight position={[0.6, 1.4, -4.6]} intensity={0.42} color={VARIANT_ACCENT[variant]} />

          {/* Gentle natural golden-hour rim light sweep */}
          <SweepingRimLight color="#FFE9BE" />

          {/* Multi-softbox HDR-style studio reflections */}
          <Environment resolution={256} frames={1}>
            <Lightformer form="rect" intensity={2.3} position={[0, 6.5, 1.2]} rotation={[Math.PI / 2, 0, 0]} scale={[8, 6, 1]} color="#FFF8EA" />
            <Lightformer form="rect" intensity={3.1} position={[5.2, 1.8, 2.8]} rotation={[0, -Math.PI / 2.6, 0]} scale={[2.2, 7.5, 1]} color="#FFEFCD" />
            <Lightformer form="rect" intensity={1.35} position={[-5.4, 1.2, 0.8]} rotation={[0, Math.PI / 2.2, 0]} scale={[7, 6, 1]} color="#DFD0B7" />
            <Lightformer form="ring" intensity={1.85} position={[0, 3.2, -5.5]} scale={6} color="#FFF2D6" />
            <Lightformer form="rect" intensity={0.62} position={[0, -3.5, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[14, 14, 1]} color="#C8B698" />
          </Environment>

          {/* Fixed low fluted travertine boutique pedestal with brushed-gold inlay rim */}
          <BoutiquePedestal />

          {/* Organic natural grass tufts swaying in a gentle breeze around the rear rim */}
          <NaturalBotanicalGrass />

          {/* Smooth natural river/limestone pebbles grounding the pedestal */}
          <NaturalPebbles />

          {/* Freely rotatable product turntable above the pedestal */}
          <StudioProductRig drag={drag} variant={variant} />

          {/* Single-bake grounded contact shadow under pedestal & pebbles */}
          <ContactShadows
            key={variant}
            position={[0, -1.22, 0]}
            opacity={0.38}
            scale={4.8}
            blur={2.4}
            far={3.2}
            resolution={256}
            frames={1}
            color="#241D13"
          />
        </Canvas>
      </div>
    </SceneErrorBoundary>
  );
}
