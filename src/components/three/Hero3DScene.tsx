import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { Hero3DFallback } from './Hero3DFallback';
import { getBrushedMetalTextures, getSoftGlowTexture, getTravertineTextures } from './pbrTextures';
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
  perfume: '#F5D69E',
  watch: '#C5D19B',
  audio: '#EEDBC2',
  bag: '#ECC898',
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

    // Cylindrical UV unwrap so horizontal travertine strata wrap seamlessly around flutes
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

/** Ultra-fine counter-rotating floating golden orbital halo rings */
function LuxuryHaloRings({ drag }: { drag: React.MutableRefObject<DragState> }) {
  const outerRingRef = useRef<THREE.Mesh | null>(null);
  const innerRingRef = useRef<THREE.Mesh | null>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const velocityBoost = drag.current.velocityYaw * 2.2;

    if (innerRingRef.current) {
      innerRingRef.current.rotation.z += dt * 0.14 - velocityBoost * dt;
      innerRingRef.current.position.y = Math.sin(t * 0.7) * 0.028;
    }
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z -= dt * 0.09 - velocityBoost * 0.6 * dt;
      outerRingRef.current.position.y = Math.cos(t * 0.55) * 0.032;
    }
  });

  return (
    <group position={[0, 0.08, -0.06]}>
      <mesh ref={innerRingRef} rotation={[1.18, 0.25, 0]}>
        <torusGeometry args={[1.42, 0.0085, 12, 96]} />
        <meshStandardMaterial
          color="#E3C16B"
          metalness={0.94}
          roughness={0.22}
          transparent
          opacity={0.74}
          envMapIntensity={1.6}
        />
      </mesh>
      <mesh ref={outerRingRef} rotation={[1.42, -0.38, 0.15]}>
        <torusGeometry args={[1.64, 0.006, 12, 96]} />
        <meshStandardMaterial
          color="#E8CA7A"
          metalness={0.92}
          roughness={0.25}
          transparent
          opacity={0.56}
          envMapIntensity={1.4}
        />
      </mesh>
    </group>
  );
}

/** 26 deterministic warm-gold ambient light motes floating gently in one draw call */
function GoldenAmbientMotes() {
  const groupRef = useRef<THREE.Group | null>(null);
  const glowTex = useMemo(() => getSoftGlowTexture(), []);

  const geometry = useMemo(() => {
    const count = 26;
    const rng = mulberry32(4207);
    const positions = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + rng() * 0.45;
      const radius = 1.15 + rng() * 0.9;
      const y = -0.82 + rng() * 2.02;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * radius * 0.85;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      groupRef.current.rotation.y += dt * 0.065;
      groupRef.current.position.y = Math.sin(t * 0.52) * 0.06;
    }
  });

  return (
    <group ref={groupRef}>
      <points geometry={geometry}>
        <pointsMaterial
          map={glowTex}
          color="#FFE39A"
          size={0.075}
          sizeAttenuation
          transparent
          opacity={0.56}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>
    </group>
  );
}

/** Moving warm champagne rim light that sweeps subtle highlights across glass, gold & leather */
function SweepingRimLight({ color }: { color: string }) {
  const lightRef = useRef<THREE.PointLight | null>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (lightRef.current) {
      lightRef.current.position.set(
        Math.sin(t * 0.42) * 3.4,
        1.75 + Math.cos(t * 0.31) * 0.5,
        -2.2 + Math.cos(t * 0.42) * 1.1
      );
    }
  });

  return <pointLight ref={lightRef} intensity={4.8} distance={9} decay={2} color={color} />;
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

    // Smooth cinematic entrance progress (0 -> 1)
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

      // Calm showroom idle sway when untouched
      drag.current.targetYaw += Math.sin(t * 0.46) * dt * 0.045;
    }

    // Subtle cursor parallax layered gently on top of user's chosen rotation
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
      // Gentle boutique floating breath + entrance rise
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

  // Pause WebGL render loop when hero leaves viewport or tab is backgrounded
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

  // Greet the user head-on whenever switching product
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
          // Only stop dragging on leave if pointer isn't captured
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
            toneMappingExposure: 1.06,
          }}
        >
          {/* Warm architectural boutique lighting */}
          <ambientLight intensity={0.44} color="#FFF9EF" />
          <directionalLight
            position={[4.0, 6.2, 4.4]}
            intensity={1.75}
            color="#FFF3D9"
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-bias={-0.0004}
            shadow-normalBias={0.02}
          />
          <directionalLight position={[-4.5, 2.4, -2.8]} intensity={0.72} color="#E6DEC8" />
          {/* Per-product subtle accent rim fill */}
          <directionalLight position={[0.6, 1.4, -4.6]} intensity={0.45} color={VARIANT_ACCENT[variant]} />

          {/* Moving warm-champagne specular sweep across glass, jade, metal & leather */}
          <SweepingRimLight color={VARIANT_ACCENT[variant]} />

          {/* Multi-softbox HDR-style studio reflections */}
          <Environment resolution={256} frames={1}>
            <Lightformer form="rect" intensity={2.45} position={[0, 6.5, 1.2]} rotation={[Math.PI / 2, 0, 0]} scale={[8, 6, 1]} color="#FFF9EE" />
            <Lightformer form="rect" intensity={3.3} position={[5.2, 1.6, 2.8]} rotation={[0, -Math.PI / 2.6, 0]} scale={[2.2, 7.5, 1]} color="#FFF1D4" />
            <Lightformer form="rect" intensity={1.38} position={[-5.4, 1.2, 0.8]} rotation={[0, Math.PI / 2.2, 0]} scale={[7, 6, 1]} color="#DFD0B7" />
            <Lightformer form="ring" intensity={2.0} position={[0, 3.2, -5.5]} scale={6} color="#FFF4DC" />
            <Lightformer form="rect" intensity={0.65} position={[0, -3.5, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[14, 14, 1]} color="#C8B698" />
          </Environment>

          {/* Fixed luxury fluted travertine boutique pedestal with gold inlay rim */}
          <BoutiquePedestal />

          {/* Counter-rotating ultra-fine golden halo rings */}
          <LuxuryHaloRings drag={drag} />

          {/* Soft floating golden ambient motes */}
          <GoldenAmbientMotes />

          {/* Freely rotatable product turntable above the pedestal */}
          <StudioProductRig drag={drag} variant={variant} />

          {/* Single-bake grounded contact shadow under pedestal */}
          <ContactShadows
            key={variant}
            position={[0, -1.22, 0]}
            opacity={0.38}
            scale={4.6}
            blur={2.3}
            far={3.0}
            resolution={256}
            frames={1}
            color="#241D13"
          />
        </Canvas>
      </div>
    </SceneErrorBoundary>
  );
}
