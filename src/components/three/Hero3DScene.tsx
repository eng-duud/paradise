import React, { useMemo, useRef, useState, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import {
  Environment,
  Float,
  Lightformer,
  RoundedBox,
  Sparkles,
} from '@react-three/drei';
import * as THREE from 'three';
import { Hero3DFallback } from './Hero3DFallback';

export type Hero3DVariant = 'perfume' | 'watch' | 'audio' | 'living';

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
 * Architectural fluted travertine plinth shared across all 4 hero slides.
 */
function FlutedPlinth() {
  const fluteAngles = useMemo(() => {
    const count = 28;
    return Array.from({ length: count }, (_, i) => (i / count) * Math.PI * 2);
  }, []);

  return (
    <group position={[0, -1.24, 0]}>
      <mesh position={[0, -0.17, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.88, 1.98, 0.14, 64]} />
        <meshStandardMaterial color="#C8B08A" roughness={0.68} metalness={0.04} />
      </mesh>

      <mesh position={[0, 0.07, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.66, 1.72, 0.36, 64]} />
        <meshStandardMaterial color="#DECAA8" roughness={0.58} metalness={0.03} />
      </mesh>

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

/* ==================== Slide 1: Perfume Arch & Flacon ==================== */
function PerfumeSculpture() {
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

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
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
    <>
      <RoundedBox
        args={[0.88, 0.2, 0.78]}
        radius={0.06}
        smoothness={5}
        position={[-0.86, -0.81, 0.08]}
        rotation={[0, 0.2, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#EFE5D3" roughness={0.48} metalness={0.03} />
      </RoundedBox>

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

      <mesh position={[0.7, -0.32, 0.3]} rotation={[0.02, -0.42, 0.02]}>
        <boxGeometry args={[0.022, 0.96, 0.025]} />
        <meshStandardMaterial color="#FFD21F" roughness={0.16} metalness={0.94} />
      </mesh>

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
        <mesh position={[0, 1.03, 0]}>
          <cylinderGeometry args={[0.162, 0.172, 0.065, 40]} />
          <meshStandardMaterial color="#FFD21F" roughness={0.15} metalness={0.95} emissive="#EBC00C" emissiveIntensity={0.12} />
        </mesh>
        <mesh position={[0, 1.44, 0]} castShadow>
          <sphereGeometry args={[0.205, 48, 48]} />
          <meshPhysicalMaterial color="#4B4E30" roughness={0.2} metalness={0.08} clearcoat={0.85} clearcoatRoughness={0.12} />
        </mesh>
        <mesh position={[0, 1.66, 0]} castShadow>
          <sphereGeometry args={[0.045, 24, 24]} />
          <meshStandardMaterial color="#FFD21F" roughness={0.14} metalness={0.95} />
        </mesh>
      </group>

      <Float speed={1.5} rotationIntensity={0.14} floatIntensity={0.22}>
        <mesh position={[-0.92, -0.38, 0.16]} castShadow>
          <sphereGeometry args={[0.29, 48, 48]} />
          <meshPhysicalMaterial color="#5B5E3C" roughness={0.18} metalness={0.06} clearcoat={0.9} clearcoatRoughness={0.1} />
        </mesh>
      </Float>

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

      <mesh ref={outerRingRef} position={[0, 0.36, 0.08]} castShadow>
        <torusGeometry args={[1.64, 0.032, 24, 128]} />
        <meshStandardMaterial color="#FFD21F" roughness={0.17} metalness={0.94} emissive="#FFD21F" emissiveIntensity={0.16} />
      </mesh>

      <group ref={innerRingRef} position={[0, 0.38, 0.1]}>
        <mesh rotation={[1.18, 0.2, 0]}>
          <torusGeometry args={[1.38, 0.011, 14, 120]} />
          <meshStandardMaterial color="#EBC00C" roughness={0.22} metalness={0.95} />
        </mesh>
        {[0, 2.094, 4.188].map((a, idx) => {
          const r = 1.38;
          return (
            <mesh key={idx} position={[Math.cos(a) * r, Math.sin(a) * r * Math.cos(1.18), Math.sin(a) * r * Math.sin(1.18)]}>
              <sphereGeometry args={[idx === 0 ? 0.075 : 0.048, 24, 24]} />
              <meshStandardMaterial color="#FFD21F" roughness={0.14} metalness={0.95} emissive="#FFD21F" emissiveIntensity={0.28} />
            </mesh>
          );
        })}
      </group>
    </>
  );
}

/* ==================== Slide 2: Classic Olive Watch & Accessories ==================== */
function WatchSculpture() {
  const haloRef = useRef<THREE.Mesh>(null);
  const minuteHandRef = useRef<THREE.Group>(null);
  const hourHandRef = useRef<THREE.Group>(null);
  const markers = useMemo(() => Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2), []);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (haloRef.current) {
      haloRef.current.rotation.z = -t * 0.22;
      haloRef.current.rotation.x = 0.52 + Math.sin(t * 0.28) * 0.08;
    }
    if (minuteHandRef.current) {
      minuteHandRef.current.rotation.z = -t * 0.35;
    }
    if (hourHandRef.current) {
      hourHandRef.current.rotation.z = -0.95 - t * 0.04;
    }
  });

  return (
    <>
      {/* Angled Travertine Display Stand */}
      <RoundedBox
        args={[1.15, 0.22, 0.92]}
        radius={0.07}
        smoothness={5}
        position={[0, -0.79, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#EFE5D3" roughness={0.48} metalness={0.02} />
      </RoundedBox>

      {/* Luxury Leather Cardholder resting beside watch */}
      <group position={[0.92, -0.76, 0.22]} rotation={[-0.25, -0.45, 0]}>
        <RoundedBox args={[0.78, 0.52, 0.08]} radius={0.035} smoothness={4} castShadow receiveShadow>
          <meshStandardMaterial color="#4B4E30" roughness={0.62} metalness={0.04} />
        </RoundedBox>
        <mesh position={[0, 0.12, 0.046]}>
          <boxGeometry args={[0.64, 0.02, 0.01]} />
          <meshStandardMaterial color="#FFD21F" roughness={0.22} metalness={0.88} />
        </mesh>
      </group>

      {/* Centerpiece Watch resting upright */}
      <group position={[-0.1, 0.22, 0.06]} rotation={[-0.14, 0.12, 0]}>
        {/* Upper Camel Leather Strap */}
        <RoundedBox args={[0.56, 0.92, 0.09]} radius={0.04} smoothness={4} position={[0, 0.98, -0.18]} rotation={[0.26, 0, 0]} castShadow>
          <meshStandardMaterial color="#B98A54" roughness={0.72} metalness={0.02} />
        </RoundedBox>
        {/* Lower Camel Leather Strap */}
        <RoundedBox args={[0.56, 0.96, 0.09]} radius={0.04} smoothness={4} position={[0, -0.96, -0.12]} rotation={[-0.18, 0, 0]} castShadow>
          <meshStandardMaterial color="#B98A54" roughness={0.72} metalness={0.02} />
        </RoundedBox>
        {/* Gold Buckle */}
        <mesh position={[0, 1.38, -0.28]} rotation={[0.26, 0, 0]}>
          <torusGeometry args={[0.24, 0.032, 12, 32]} />
          <meshStandardMaterial color="#FFD21F" roughness={0.16} metalness={0.94} />
        </mesh>

        {/* Brushed Gold Watch Case */}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.78, 0.76, 0.2, 64]} />
          <meshStandardMaterial color="#D6B14D" roughness={0.2} metalness={0.92} />
        </mesh>
        {/* Gold Bezel Ring */}
        <mesh position={[0, 0, 0.1]}>
          <torusGeometry args={[0.74, 0.055, 20, 72]} />
          <meshStandardMaterial color="#FFD21F" roughness={0.15} metalness={0.95} emissive="#EBC00C" emissiveIntensity={0.08} />
        </mesh>
        {/* Crown */}
        <mesh position={[0.84, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.085, 0.085, 0.12, 24]} />
          <meshStandardMaterial color="#FFD21F" roughness={0.18} metalness={0.94} />
        </mesh>

        {/* Deep Olive Sunburst Dial */}
        <mesh position={[0, 0, 0.085]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.69, 0.69, 0.04, 64]} />
          <meshPhysicalMaterial
            color="#484C2E"
            roughness={0.24}
            metalness={0.28}
            clearcoat={0.95}
            clearcoatRoughness={0.08}
          />
        </mesh>

        {/* 12 Gold Hour Markers */}
        {markers.map((angle, i) => {
          const isQuarter = i % 3 === 0;
          const r = 0.56;
          return (
            <mesh
              key={i}
              position={[Math.cos(angle) * r, Math.sin(angle) * r, 0.115]}
              rotation={[0, 0, angle]}
            >
              <boxGeometry args={[isQuarter ? 0.11 : 0.07, isQuarter ? 0.028 : 0.018, 0.016]} />
              <meshStandardMaterial color="#FFD21F" roughness={0.16} metalness={0.94} />
            </mesh>
          );
        })}

        {/* Hour Hand */}
        <group ref={hourHandRef} position={[0, 0, 0.135]}>
          <mesh position={[0, 0.16, 0]}>
            <boxGeometry args={[0.032, 0.34, 0.015]} />
            <meshStandardMaterial color="#FFD21F" roughness={0.14} metalness={0.95} />
          </mesh>
        </group>

        {/* Minute Hand */}
        <group ref={minuteHandRef} position={[0, 0, 0.148]}>
          <mesh position={[0, 0.24, 0]}>
            <boxGeometry args={[0.022, 0.48, 0.014]} />
            <meshStandardMaterial color="#FBF8F2" roughness={0.16} metalness={0.85} />
          </mesh>
        </group>

        {/* Center Pin */}
        <mesh position={[0, 0, 0.16]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.042, 0.042, 0.03, 24]} />
          <meshStandardMaterial color="#FFD21F" roughness={0.14} metalness={0.96} />
        </mesh>
      </group>

      {/* Orbital Luxury Gold Ring */}
      <mesh ref={haloRef} position={[0, 0.24, 0.02]}>
        <torusGeometry args={[1.56, 0.026, 20, 128]} />
        <meshStandardMaterial color="#FFD21F" roughness={0.18} metalness={0.94} emissive="#FFD21F" emissiveIntensity={0.15} />
      </mesh>
    </>
  );
}

/* ==================== Slide 3: ANC Headphones & Bluetooth Speaker ==================== */
function AudioSculpture() {
  const wave1Ref = useRef<THREE.Mesh>(null);
  const wave2Ref = useRef<THREE.Mesh>(null);
  const hpRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (hpRef.current) {
      hpRef.current.rotation.y = Math.sin(t * 0.35) * 0.14 - 0.18;
    }
    if (wave1Ref.current) {
      const p1 = (t * 0.45) % 1;
      const s1 = 0.8 + p1 * 0.9;
      wave1Ref.current.scale.set(s1, s1, 1);
      (wave1Ref.current.material as THREE.MeshStandardMaterial).opacity = (1 - p1) * 0.7;
    }
    if (wave2Ref.current) {
      const p2 = ((t * 0.45) + 0.5) % 1;
      const s2 = 0.8 + p2 * 0.9;
      wave2Ref.current.scale.set(s2, s2, 1);
      (wave2Ref.current.material as THREE.MeshStandardMaterial).opacity = (1 - p2) * 0.7;
    }
  });

  return (
    <>
      {/* Headphone Pedestal Step */}
      <RoundedBox args={[1.38, 0.18, 1.0]} radius={0.07} smoothness={4} position={[-0.4, -0.82, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#EFE5D3" roughness={0.46} metalness={0.02} />
      </RoundedBox>

      {/* Matte Warm-Sand Over-Ear ANC Headphones */}
      <Float speed={1.6} rotationIntensity={0.08} floatIntensity={0.18}>
        <group ref={hpRef} position={[-0.36, 0.22, 0.08]} rotation={[0.04, -0.2, 0.04]}>
          {/* Curved Headband */}
          <mesh position={[0, 0.18, 0]} castShadow>
            <torusGeometry args={[0.88, 0.105, 24, 64, Math.PI]} />
            <meshPhysicalMaterial color="#DDD0BA" roughness={0.42} metalness={0.04} clearcoat={0.18} />
          </mesh>
          {/* Gold Hinges */}
          <mesh position={[-0.86, 0.04, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.06, 0.34, 24]} />
            <meshStandardMaterial color="#FFD21F" roughness={0.16} metalness={0.94} />
          </mesh>
          <mesh position={[0.86, 0.04, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.06, 0.34, 24]} />
            <meshStandardMaterial color="#FFD21F" roughness={0.16} metalness={0.94} />
          </mesh>

          {/* Left Earcup */}
          <group position={[-0.78, -0.32, 0]} rotation={[0, 0, Math.PI / 2 - 0.12]}>
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[0.42, 0.44, 0.22, 40]} />
              <meshPhysicalMaterial color="#DDD0BA" roughness={0.38} metalness={0.04} clearcoat={0.22} />
            </mesh>
            <mesh position={[0, -0.13, 0]}>
              <torusGeometry args={[0.31, 0.11, 20, 48]} />
              <meshStandardMaterial color="#C8B497" roughness={0.78} metalness={0.0} />
            </mesh>
            <mesh position={[0, 0.115, 0]}>
              <torusGeometry args={[0.38, 0.018, 12, 48]} />
              <meshStandardMaterial color="#FFD21F" roughness={0.16} metalness={0.95} />
            </mesh>
          </group>

          {/* Right Earcup */}
          <group position={[0.78, -0.32, 0]} rotation={[0, 0, -Math.PI / 2 + 0.12]}>
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[0.42, 0.44, 0.22, 40]} />
              <meshPhysicalMaterial color="#DDD0BA" roughness={0.38} metalness={0.04} clearcoat={0.22} />
            </mesh>
            <mesh position={[0, -0.13, 0]}>
              <torusGeometry args={[0.31, 0.11, 20, 48]} />
              <meshStandardMaterial color="#C8B497" roughness={0.78} metalness={0.0} />
            </mesh>
            <mesh position={[0, 0.115, 0]}>
              <torusGeometry args={[0.38, 0.018, 12, 48]} />
              <meshStandardMaterial color="#FFD21F" roughness={0.16} metalness={0.95} />
            </mesh>
          </group>
        </group>
      </Float>

      {/* Deep Olive & Brass Bluetooth Speaker */}
      <group position={[0.92, -0.45, 0.32]}>
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.48, 0.5, 0.88, 48]} />
          <meshPhysicalMaterial color="#4B4E30" roughness={0.32} metalness={0.36} clearcoat={0.35} />
        </mesh>
        {/* Top Brass Acoustic Grille */}
        <mesh position={[0, 0.445, 0]}>
          <cylinderGeometry args={[0.455, 0.455, 0.035, 48]} />
          <meshStandardMaterial color="#D6B14D" roughness={0.22} metalness={0.92} />
        </mesh>
        {/* Bottom Gold Rim */}
        <mesh position={[0, -0.42, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.495, 0.025, 16, 64]} />
          <meshStandardMaterial color="#FFD21F" roughness={0.18} metalness={0.94} />
        </mesh>
        {/* Animated Golden Acoustic Rings */}
        <mesh ref={wave1Ref} position={[0, 0.65, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.42, 0.014, 12, 64]} />
          <meshStandardMaterial color="#FFD21F" emissive="#FFD21F" emissiveIntensity={0.4} transparent opacity={0.6} roughness={0.2} metalness={0.9} />
        </mesh>
        <mesh ref={wave2Ref} position={[0, 0.82, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.42, 0.014, 12, 64]} />
          <meshStandardMaterial color="#FFD21F" emissive="#FFD21F" emissiveIntensity={0.4} transparent opacity={0.6} roughness={0.2} metalness={0.9} />
        </mesh>
      </group>
    </>
  );
}

/* ==================== Slide 4: Cordless Table Lamp & Travertine Candle ==================== */
function LivingSculpture() {
  const glowRef = useRef<THREE.Mesh>(null);
  const fluteAngles = useMemo(() => Array.from({ length: 16 }, (_, i) => (i / 16) * Math.PI * 2), []);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (glowRef.current) {
      (glowRef.current.material as THREE.MeshStandardMaterial).emissiveIntensity =
        1.15 + Math.sin(t * 2.0) * 0.22;
    }
  });

  return (
    <>
      {/* Cordless Olive & Gold Architectural Table Lamp */}
      <group position={[0.42, -0.9, -0.02]}>
        {/* Weighted Base */}
        <mesh position={[0, 0.07, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.52, 0.56, 0.14, 48]} />
          <meshPhysicalMaterial color="#4B4E30" roughness={0.34} metalness={0.25} clearcoat={0.3} />
        </mesh>
        <mesh position={[0, 0.14, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.51, 0.02, 16, 64]} />
          <meshStandardMaterial color="#FFD21F" roughness={0.18} metalness={0.94} />
        </mesh>
        {/* Gold Collar + Stem */}
        <mesh position={[0, 0.22, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.15, 0.18, 32]} />
          <meshStandardMaterial color="#FFD21F" roughness={0.18} metalness={0.94} />
        </mesh>
        <mesh position={[0, 1.05, 0]} castShadow>
          <cylinderGeometry args={[0.068, 0.068, 1.54, 32]} />
          <meshPhysicalMaterial color="#5B5E3C" roughness={0.32} metalness={0.22} />
        </mesh>
        <mesh position={[0, 1.66, 0]}>
          <cylinderGeometry args={[0.14, 0.1, 0.22, 32]} />
          <meshStandardMaterial color="#FFD21F" roughness={0.18} metalness={0.94} />
        </mesh>
        {/* Olive Dome Shade */}
        <mesh position={[0, 1.72, 0]} castShadow>
          <sphereGeometry args={[0.72, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
          <meshPhysicalMaterial
            color="#5B5E3C"
            roughness={0.3}
            metalness={0.2}
            clearcoat={0.4}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Gold Top Finial */}
        <mesh position={[0, 2.45, 0]}>
          <cylinderGeometry args={[0.1, 0.11, 0.08, 32]} />
          <meshStandardMaterial color="#FFD21F" roughness={0.16} metalness={0.95} />
        </mesh>
        {/* Warm Glowing Underside Diffuser */}
        <mesh ref={glowRef} position={[0, 1.62, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.66, 48]} />
          <meshStandardMaterial
            color="#FFF4CC"
            emissive="#FFD21F"
            emissiveIntensity={1.2}
            roughness={0.3}
          />
        </mesh>
        {/* Warm local light pool */}
        <pointLight position={[0, 1.25, 0]} color="#FFE29A" intensity={2.4} distance={4.5} decay={2} />
      </group>

      {/* Fluted Travertine Scented Candle with Gold Lid */}
      <group position={[-0.78, -0.45, 0.28]}>
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.48, 0.48, 0.92, 48]} />
          <meshStandardMaterial color="#E5D4B8" roughness={0.62} metalness={0.02} />
        </mesh>
        {fluteAngles.map((angle, idx) => (
          <mesh key={idx} position={[Math.cos(angle) * 0.48, 0, Math.sin(angle) * 0.48]} castShadow>
            <cylinderGeometry args={[0.045, 0.045, 0.9, 10]} />
            <meshStandardMaterial color="#F2E7D5" roughness={0.56} metalness={0.02} />
          </mesh>
        ))}
        {/* Brushed Gold Lid */}
        <mesh position={[0, 0.51, 0]} castShadow>
          <cylinderGeometry args={[0.505, 0.505, 0.14, 48]} />
          <meshStandardMaterial color="#D6B14D" roughness={0.2} metalness={0.94} />
        </mesh>
      </group>

      {/* Soft Floating Ceramic Accent Sphere */}
      <Float speed={1.8} rotationIntensity={0.12} floatIntensity={0.2}>
        <mesh position={[-0.82, 0.62, -0.1]} castShadow>
          <sphereGeometry args={[0.2, 36, 36]} />
          <meshPhysicalMaterial color="#FBF8F2" roughness={0.25} clearcoat={0.75} />
        </mesh>
      </Float>
    </>
  );
}

function ParadiseSculpture({
  drag,
  variant,
}: {
  drag: React.MutableRefObject<DragState>;
  variant: Hero3DVariant;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const contentRef = useRef<THREE.Group>(null);
  const transitionScale = useRef(0.65);

  useEffect(() => {
    transitionScale.current = 0.68;
  }, [variant]);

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

    if (contentRef.current) {
      transitionScale.current = THREE.MathUtils.lerp(transitionScale.current, 1, dt * 6.5);
      const s = transitionScale.current;
      contentRef.current.scale.set(s, s, s);
    }
  });

  return (
    <group ref={rootRef} position={[0, -0.04, 0]} scale={0.82}>
      <FlutedPlinth />
      <group ref={contentRef}>
        {variant === 'perfume' && <PerfumeSculpture />}
        {variant === 'watch' && <WatchSculpture />}
        {variant === 'audio' && <AudioSculpture />}
        {variant === 'living' && <LivingSculpture />}
      </group>
      <Sparkles
        count={20}
        scale={[4.2, 3.2, 2.8]}
        position={[0, 0.35, 0.2]}
        size={2.2}
        speed={0.28}
        opacity={0.55}
        color="#FFD21F"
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

export default function Hero3DScene({ variant = 'perfume' }: { variant?: Hero3DVariant }) {
  const drag = useRef<DragState>({
    pointerX: 0,
    pointerY: 0,
    dragging: false,
    lastX: 0,
    targetYaw: 0,
    velocityYaw: 0,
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

  // Reset gentle yaw on slide switch so the new sculpture greets the user head-on
  useEffect(() => {
    drag.current.targetYaw = 0;
    drag.current.velocityYaw = 0;
  }, [variant]);

  const dpr = useMemo<[number, number]>(() => [1, 1.85], []);

  if (!canRenderWebGL) {
    return <Hero3DFallback variant={variant} />;
  }

  return (
    <SceneErrorBoundary fallback={<Hero3DFallback variant={variant} />}>
      <div
        ref={containerRef}
        className="relative h-full w-full min-h-[200px] sm:min-h-[320px] lg:min-h-[460px] rounded-xl lg:rounded-[2rem] overflow-hidden cursor-grab active:cursor-grabbing select-none touch-none"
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
        <div
          className="absolute bottom-[11%] left-1/2 -translate-x-1/2 h-14 w-[66%] rounded-full pointer-events-none blur-2xl opacity-55"
          style={{ background: 'radial-gradient(ellipse at center, rgba(38,40,24,0.34) 0%, rgba(196,172,133,0.18) 52%, transparent 76%)' }}
        />
        <div
          className="absolute top-[12%] left-1/2 -translate-x-1/2 h-56 w-[76%] rounded-full pointer-events-none blur-3xl opacity-45"
          style={{ background: 'radial-gradient(circle, rgba(255,210,31,0.22) 0%, rgba(251,248,242,0.45) 50%, transparent 80%)' }}
        />

        <Canvas
          frameloop={isInView && isTabVisible ? 'always' : 'demand'}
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
          <ParadiseSculpture drag={drag} variant={variant} />
        </Canvas>
      </div>
    </SceneErrorBoundary>
  );
}
