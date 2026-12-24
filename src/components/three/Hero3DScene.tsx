import React, { useMemo, useRef, useState, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import {
  ContactShadows,
  Environment,
  Float,
  Lightformer,
  RoundedBox,
  Sparkles,
} from '@react-three/drei';
import * as THREE from 'three';
import { Hero3DFallback } from './Hero3DFallback';

interface DragState {
  pointerX: number;
  pointerY: number;
  dragging: boolean;
  lastX: number;
  targetYaw: number;
  velocityYaw: number;
}

/**
 * Seamless beveled architectural arch built via ExtrudeGeometry so there are
 * zero visible seams between pillars and crown.
 */
function usePortalArchGeometry() {
  return useMemo(() => {
    const outerR = 1.28;
    const innerR = 0.88;
    const legH = 1.15;

    const shape = new THREE.Shape();
    shape.moveTo(-outerR, -legH);
    shape.lineTo(-outerR, 0);
    shape.absarc(0, 0, outerR, Math.PI, 0, true);
    shape.lineTo(outerR, -legH);
    shape.lineTo(innerR, -legH);
    shape.lineTo(innerR, 0);
    shape.absarc(0, 0, innerR, 0, Math.PI, false);
    shape.lineTo(-innerR, -legH);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.04,
      bevelSegments: 5,
      curveSegments: 64,
    });
    geo.center();
    return geo;
  }, []);
}

/**
 * Sculptural artisan ceramic & satin-stone vessel created via LatheGeometry.
 */
function useVesselGeometry() {
  return useMemo(() => {
    const points = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.26, 0.0),
      new THREE.Vector2(0.32, 0.06),
      new THREE.Vector2(0.42, 0.24),
      new THREE.Vector2(0.46, 0.48),
      new THREE.Vector2(0.41, 0.72),
      new THREE.Vector2(0.26, 0.92),
      new THREE.Vector2(0.15, 1.02),
      new THREE.Vector2(0.145, 1.18),
      new THREE.Vector2(0.19, 1.22),
      new THREE.Vector2(0.19, 1.26),
      new THREE.Vector2(0.0, 1.26),
    ];
    const geo = new THREE.LatheGeometry(points, 64);
    geo.computeVertexNormals();
    return geo;
  }, []);
}

/**
 * Architectural fluted travertine plinth composed of concentric tiers,
 * 28 perimeter flutes, and a brushed-gold collar inlay.
 */
function FlutedPlinth() {
  const fluteAngles = useMemo(() => {
    const count = 28;
    return Array.from({ length: count }, (_, i) => (i / count) * Math.PI * 2);
  }, []);

  return (
    <group position={[0, -1.24, 0]}>
      {/* Base shadow disc */}
      <mesh position={[0, -0.17, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.88, 1.98, 0.14, 64]} />
        <meshStandardMaterial color="#C8B08A" roughness={0.68} metalness={0.04} />
      </mesh>

      {/* Main warm-sand core cylinder */}
      <mesh position={[0, 0.07, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.66, 1.72, 0.36, 64]} />
        <meshStandardMaterial color="#DECAA8" roughness={0.58} metalness={0.03} />
      </mesh>

      {/* Fluted architectural ribs */}
      {fluteAngles.map((angle, i) => (
        <mesh
          key={i}
          position={[Math.cos(angle) * 1.665, 0.07, Math.sin(angle) * 1.665]}
          castShadow
          receiveShadow
        >
          <cylinderGeometry args={[0.046, 0.048, 0.34, 12]} />
          <meshStandardMaterial color="#E9D9BF" roughness={0.55} metalness={0.02} />
        </mesh>
      ))}

      {/* Precision brushed-gold inlay collar */}
      <mesh position={[0, 0.255, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.68, 0.022, 16, 96]} />
        <meshStandardMaterial
          color="#FFD21F"
          roughness={0.18}
          metalness={0.92}
          emissive="#EBC00C"
          emissiveIntensity={0.1}
        />
      </mesh>

      {/* Ivory honed marble top slab */}
      <mesh position={[0, 0.3, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.69, 1.7, 0.08, 64]} />
        <meshPhysicalMaterial
          color="#FBF8F2"
          roughness={0.34}
          metalness={0.02}
          clearcoat={0.35}
          clearcoatRoughness={0.28}
        />
      </mesh>
    </group>
  );
}

function ParadiseSculpture({ drag }: { drag: React.MutableRefObject<DragState> }) {
  const rootRef = useRef<THREE.Group>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Group>(null);
  const prismRef = useRef<THREE.Mesh>(null);
  const vesselRef = useRef<THREE.Group>(null);

  const archGeo = usePortalArchGeometry();
  const vesselGeo = useVesselGeometry();

  useEffect(() => {
    return () => {
      archGeo.dispose();
      vesselGeo.dispose();
    };
  }, [archGeo, vesselGeo]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();

    if (!drag.current.dragging) {
      drag.current.targetYaw += drag.current.velocityYaw;
      drag.current.velocityYaw *= Math.pow(0.08, dt);
    }

    if (rootRef.current) {
      const desiredY =
        drag.current.targetYaw + drag.current.pointerX * 0.32 + Math.sin(t * 0.24) * 0.14;
      const desiredX = -drag.current.pointerY * 0.12 + 0.07;

      rootRef.current.rotation.y = THREE.MathUtils.lerp(rootRef.current.rotation.y, desiredY, dt * 3.4);
      rootRef.current.rotation.x = THREE.MathUtils.lerp(rootRef.current.rotation.x, desiredX, dt * 3.4);
    }

    if (outerRingRef.current) {
      outerRingRef.current.rotation.z = t * 0.18;
      outerRingRef.current.rotation.x = 0.72 + Math.sin(t * 0.32) * 0.08;
    }

    if (innerRingRef.current) {
      innerRingRef.current.rotation.y = -t * 0.28;
      innerRingRef.current.rotation.z = 0.42 + Math.cos(t * 0.25) * 0.08;
    }

    if (prismRef.current) {
      prismRef.current.rotation.y = t * 0.45;
      prismRef.current.rotation.x = Math.sin(t * 0.5) * 0.22;
    }

    if (vesselRef.current) {
      vesselRef.current.rotation.y = Math.sin(t * 0.3) * 0.12;
    }
  });

  return (
    <group ref={rootRef} position={[0, -0.04, 0]} scale={0.82}>
      <FlutedPlinth />

      {/* Elevated warm ivory side step */}
      <RoundedBox
        args={[1.18, 0.26, 1.05]}
        radius={0.07}
        smoothness={5}
        position={[-0.64, -0.77, 0.24]}
        rotation={[0, 0.18, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#EFE5D3" roughness={0.48} metalness={0.03} />
      </RoundedBox>

      {/* Beveled sand monolith */}
      <RoundedBox
        args={[0.58, 1.18, 0.38]}
        radius={0.11}
        smoothness={5}
        position={[0.84, -0.32, 0.12]}
        rotation={[0.02, -0.42, 0.02]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          color="#E5D4B8"
          roughness={0.36}
          metalness={0.04}
          clearcoat={0.25}
          clearcoatRoughness={0.32}
        />
      </RoundedBox>

      {/* Thin gold vertical accent inlay on monolith */}
      <mesh position={[0.7, -0.32, 0.3]} rotation={[0.02, -0.42, 0.02]}>
        <boxGeometry args={[0.022, 0.96, 0.025]} />
        <meshStandardMaterial color="#FFD21F" roughness={0.16} metalness={0.94} />
      </mesh>

      {/* Seamless beveled olive gallery arch */}
      <mesh
        geometry={archGeo}
        position={[-0.08, 0.22, -0.34]}
        rotation={[0, 0.14, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          color="#5B5E3C"
          roughness={0.4}
          metalness={0.08}
          clearcoat={0.22}
          clearcoatRoughness={0.45}
        />
      </mesh>

      {/* Inner gold hairline arch halo */}
      <mesh position={[-0.08, 0.42, -0.14]} rotation={[0, 0.14, 0]}>
        <torusGeometry args={[0.89, 0.016, 12, 80, Math.PI]} />
        <meshStandardMaterial
          color="#FFD21F"
          roughness={0.18}
          metalness={0.92}
          emissive="#FFD21F"
          emissiveIntensity={0.14}
        />
      </mesh>

      {/* Centerpiece sculpted luxury ceramic vessel / flacon */}
      <group ref={vesselRef} position={[-0.06, -0.9, 0.28]} scale={1.12}>
        <mesh geometry={vesselGeo} castShadow receiveShadow>
          <meshPhysicalMaterial
            color="#F6EFE2"
            roughness={0.24}
            metalness={0.04}
            clearcoat={0.78}
            clearcoatRoughness={0.14}
            sheen={0.25}
            sheenColor="#D8C3A0"
          />
        </mesh>

        {/* Brushed-gold neck collar */}
        <mesh position={[0, 1.03, 0]}>
          <cylinderGeometry args={[0.162, 0.172, 0.065, 40]} />
          <meshStandardMaterial
            color="#FFD21F"
            roughness={0.15}
            metalness={0.95}
            emissive="#EBC00C"
            emissiveIntensity={0.12}
          />
        </mesh>

        {/* Sculpted deep-olive stone stopper sphere */}
        <mesh position={[0, 1.44, 0]} castShadow>
          <sphereGeometry args={[0.205, 48, 48]} />
          <meshPhysicalMaterial
            color="#4B4E30"
            roughness={0.2}
            metalness={0.08}
            clearcoat={0.85}
            clearcoatRoughness={0.12}
          />
        </mesh>

        {/* Tiny golden crown finial */}
        <mesh position={[0, 1.66, 0]} castShadow>
          <sphereGeometry args={[0.045, 24, 24]} />
          <meshStandardMaterial color="#FFD21F" roughness={0.14} metalness={0.95} />
        </mesh>
      </group>

      {/* Glossy olive ceramic counterweight sphere */}
      <Float speed={1.5} rotationIntensity={0.16} floatIntensity={0.28}>
        <mesh position={[-0.78, -0.25, 0.34]} castShadow>
          <sphereGeometry args={[0.31, 48, 48]} />
          <meshPhysicalMaterial
            color="#5B5E3C"
            roughness={0.18}
            metalness={0.06}
            clearcoat={0.9}
            clearcoatRoughness={0.1}
          />
        </mesh>
      </Float>

      {/* Floating faceted crystal prism */}
      <Float speed={2.1} rotationIntensity={0.45} floatIntensity={0.42}>
        <mesh ref={prismRef} position={[0.74, 0.92, 0.52]} castShadow>
          <octahedronGeometry args={[0.21, 0]} />
          <meshPhysicalMaterial
            color="#FFF7D6"
            roughness={0.08}
            metalness={0.12}
            clearcoat={1}
            clearcoatRoughness={0.05}
            reflectivity={1}
            iridescence={0.65}
            iridescenceIOR={1.35}
            transparent
            opacity={0.88}
          />
        </mesh>
      </Float>

      {/* Outer brushed-gold orbital ring */}
      <mesh ref={outerRingRef} position={[0, 0.36, 0.08]} castShadow>
        <torusGeometry args={[1.64, 0.032, 24, 128]} />
        <meshStandardMaterial
          color="#FFD21F"
          roughness={0.17}
          metalness={0.94}
          emissive="#FFD21F"
          emissiveIntensity={0.16}
        />
      </mesh>

      {/* Inner fine counter-rotating filament ring with golden satellites */}
      <group ref={innerRingRef} position={[0, 0.38, 0.1]}>
        <mesh rotation={[1.18, 0.2, 0]}>
          <torusGeometry args={[1.38, 0.011, 14, 120]} />
          <meshStandardMaterial
            color="#EBC00C"
            roughness={0.22}
            metalness={0.95}
          />
        </mesh>
        {[0, 2.094, 4.188].map((a, idx) => {
          const r = 1.38;
          const x = Math.cos(a) * r;
          const y = Math.sin(a) * r * Math.cos(1.18);
          const z = Math.sin(a) * r * Math.sin(1.18);
          return (
            <mesh key={idx} position={[x, y, z]}>
              <sphereGeometry args={[idx === 0 ? 0.075 : 0.048, 24, 24]} />
              <meshStandardMaterial
                color="#FFD21F"
                roughness={0.14}
                metalness={0.95}
                emissive="#FFD21F"
                emissiveIntensity={0.28}
              />
            </mesh>
          );
        })}
      </group>

      {/* Sparse golden ambient dust motes */}
      <Sparkles
        count={20}
        scale={[4.2, 3.2, 2.8]}
        position={[0, 0.35, 0.2]}
        size={2.2}
        speed={0.28}
        opacity={0.55}
        color="#FFD21F"
      />

      <ContactShadows
        position={[0, -1.48, 0]}
        opacity={0.42}
        scale={7.2}
        blur={2.4}
        far={3.5}
        color="#262818"
      />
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

export default function Hero3DScene() {
  const drag = useRef<DragState>({
    pointerX: 0,
    pointerY: 0,
    dragging: false,
    lastX: 0,
    targetYaw: 0,
    velocityYaw: 0,
  });
  const [canRenderWebGL, setCanRenderWebGL] = useState(true);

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

  const dpr = useMemo<[number, number]>(() => [1, 1.85], []);

  if (!canRenderWebGL) {
    return <Hero3DFallback />;
  }

  return (
    <SceneErrorBoundary fallback={<Hero3DFallback />}>
      <div
        className="relative h-full w-full min-h-[340px] md:min-h-[460px] rounded-[2rem] overflow-hidden cursor-grab active:cursor-grabbing select-none touch-none"
        onPointerDown={(e) => {
          drag.current.dragging = true;
          drag.current.lastX = e.clientX;
          drag.current.velocityYaw = 0;
        }}
        onPointerUp={() => {
          drag.current.dragging = false;
        }}
        onPointerCancel={() => {
          drag.current.dragging = false;
        }}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          drag.current.pointerX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          drag.current.pointerY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
          if (drag.current.dragging) {
            const dx = e.clientX - drag.current.lastX;
            drag.current.lastX = e.clientX;
            const deltaYaw = dx * 0.0085;
            drag.current.targetYaw += deltaYaw;
            drag.current.velocityYaw = deltaYaw * 0.55;
          }
        }}
        onPointerLeave={() => {
          drag.current.dragging = false;
          drag.current.pointerX = 0;
          drag.current.pointerY = 0;
        }}
      >
        {/* Warm studio backdrop glow */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 38%, rgba(251,248,242,0.92) 0%, rgba(239,229,211,0.58) 46%, rgba(216,195,160,0.12) 82%)',
          }}
        />
        <div
          className="absolute -bottom-10 left-1/2 -translate-x-1/2 h-40 w-[82%] rounded-full pointer-events-none blur-3xl opacity-45"
          style={{ background: 'radial-gradient(circle, rgba(255,210,31,0.42) 0%, rgba(91,94,60,0.12) 60%, transparent 100%)' }}
        />

        <Canvas
          shadows
          dpr={dpr}
          camera={{ position: [0, 0.36, 6.2], fov: 35 }}
          gl={{ alpha: true, antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.06 }}
        >
          <ambientLight intensity={0.55} color="#FFF8EC" />
          <directionalLight
            position={[4.5, 6.5, 4.5]}
            intensity={1.7}
            color="#FFF5DF"
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-bias={-0.0004}
          />
          <directionalLight position={[-4.5, 2.5, -2.5]} intensity={0.7} color="#C7C9A4" />
          <pointLight position={[1.8, 2.2, 2.4]} intensity={1.1} color="#FFD21F" decay={2} distance={8} />
          <Environment resolution={256} frames={1}>
            <Lightformer form="ring" intensity={2.2} position={[0, 6, 2]} scale={8} color="#FFF8E8" />
            <Lightformer form="circle" intensity={2.8} position={[5, 2.4, 3]} scale={4} color="#FFE37A" />
            <Lightformer form="rect" intensity={1.2} position={[-5, 1.5, -2]} scale={[10, 6, 1]} color="#D8C3A0" />
            <Lightformer form="rect" intensity={0.8} position={[0, -3, 2]} scale={[12, 4, 1]} color="#5B5E3C" />
          </Environment>
          <ParadiseSculpture drag={drag} />
        </Canvas>
      </div>
    </SceneErrorBoundary>
  );
}
